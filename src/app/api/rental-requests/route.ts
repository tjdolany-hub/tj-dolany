import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getStaffUser } from "@/lib/auth";
import { z } from "zod";
import { sendNewRequestNotification } from "@/lib/email";
import { getClientIp, isRateLimited } from "@/lib/rate-limit";

// ── Schemas ──

const requestSchema = z.object({
  event_type: z.enum(["pronajem", "volne"]),
  event_name: z.string().max(100).nullable().optional(),
  organizer: z.string().max(100).nullable().optional(),
  is_public: z.boolean().default(false),
  location: z.string().min(1, "Místo je povinné").max(200),
  date: z.string().min(1, "Datum je povinné").max(40),
  end_date: z.string().max(40).nullable().optional(),
  time: z.string().max(20).nullable().optional(),
  time_to: z.string().max(20).nullable().optional(),
  all_day: z.boolean().default(false),
  contact_name: z.string().max(100).nullable().optional(),
  contact_phone: z.string().max(20).nullable().optional(),
  contact_email: z.string().email("Neplatný email").max(254).nullable().optional(),
  description: z.string().max(500).nullable().optional(),
  note: z.string().max(500).nullable().optional(),
});

// ── POST: Public — create a new request ──

export async function POST(req: NextRequest) {
  if (await isRateLimited("rental", getClientIp(req), 3, 3600)) {
    return NextResponse.json(
      { error: "Příliš mnoho žádostí. Zkuste to za hodinu." },
      { status: 429 }
    );
  }

  const body = await req.json();
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 }
    );
  }

  const data = parsed.data;

  const admin = await createServiceClient();
  const { error } = await admin.from("rental_requests").insert({
    event_name: data.event_name || null,
    event_type: data.event_type,
    organizer: data.organizer || null,
    is_public: data.is_public,
    location: data.location,
    date: data.date,
    end_date: data.end_date || null,
    time: data.time || null,
    time_to: data.time_to || null,
    all_day: data.all_day,
    contact_name: data.contact_name || null,
    contact_phone: data.contact_phone || null,
    contact_email: data.contact_email || null,
    description: data.description || null,
    note: data.note || null,
  });

  if (error) {
    return NextResponse.json({ error: "Chyba při ukládání žádosti." }, { status: 500 });
  }

  // Send notification email (non-blocking — don't fail the request)
  try {
    await sendNewRequestNotification({
      eventType: data.event_type,
      eventName: data.event_name || null,
      organizer: data.organizer || null,
      isPublic: data.is_public,
      location: data.location,
      date: data.date,
      endDate: data.end_date || null,
      time: data.time || null,
      timeTo: data.time_to || null,
      allDay: data.all_day,
      contactName: data.contact_name || null,
      contactPhone: data.contact_phone || null,
      contactEmail: data.contact_email || null,
      note: data.note || null,
    });
  } catch (e) {
    // Email failure should not break the request
    console.error("Failed to send rental request notification email", e);
  }

  return NextResponse.json({ success: true }, { status: 201 });
}

// ── GET: Admin — list requests ──

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getStaffUser(supabase);
  if (!user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const status = req.nextUrl.searchParams.get("status");

  const admin = await createServiceClient();
  let query = admin
    .from("rental_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (status && ["pending", "approved", "rejected"].includes(status)) {
    query = query.eq("status", status as "pending" | "approved" | "rejected");
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data ?? []);
}
