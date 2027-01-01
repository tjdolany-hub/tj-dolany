import { NextResponse } from "next/server";
import { revalidatePublicPages } from "@/lib/revalidate";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getStaffUser } from "@/lib/auth";
import { recomputeAllSeasons } from "@/lib/stats";

export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await getStaffUser(supabase);
  if (!user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const admin = await createServiceClient();
  const seasons = await recomputeAllSeasons(admin);

  revalidatePublicPages();
  return NextResponse.json({ ok: true, seasons });
}
