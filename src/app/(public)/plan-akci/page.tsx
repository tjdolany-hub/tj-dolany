import { createPublicClient, createServiceClient } from "@/lib/supabase/server";
import { assertLoaded } from "@/lib/supabase/query";
import type { Metadata } from "next";
import PlanAkciClient from "./PlanAkciClient";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Plán akcí a zápasů",
  description: "Kalendář akcí, zápasů a plánované události TJ Dolany.",
  openGraph: {
    title: "Plán akcí a zápasů | TJ Dolany",
    description: "Kalendář akcí, zápasů a plánované události TJ Dolany.",
  },
};

export default async function PlanAkciPage() {
  const supabase = createPublicClient();
  // Service client bypasses RLS — calendar must show ALL events (including private rentals)
  const serviceClient = await createServiceClient();
  const now = new Date().toISOString();

  // Calendar range: 12 months back, to end of next calendar year
  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);
  const endOfNextYear = `${new Date().getFullYear() + 1}-12-31T23:59:59.999Z`;

  const [upcomingResult, allEventsResult, scheduleResult] = await Promise.all([
    // Next 5 upcoming TJ events only (akce + zapas, not volne/pronajem)
    supabase
      .from("calendar_events")
      .select("id, title, description, date, event_type, location, organizer")
      .in("event_type", ["akce", "zapas"])
      .eq("is_public", true)
      .is("deleted_at", null)
      .gte("date", now)
      .order("date", { ascending: true })
      .limit(5),
    // Events for calendar — 12 months back to end of next year
    serviceClient
      .from("calendar_events")
      .select("id, title, description, date, end_date, all_day, event_type, location, organizer, is_public")
      .is("deleted_at", null)
      .gte("date", twelveMonthsAgo.toISOString())
      .lte("date", endOfNextYear)
      .order("date", { ascending: true }),
    // Weekly schedule
    supabase
      .from("weekly_schedule")
      .select("*")
      .order("day_of_week", { ascending: true }),
  ]);

  assertLoaded("plan-akci", { upcoming: upcomingResult, allEvents: allEventsResult, schedule: scheduleResult });

  return (
    <PlanAkciClient
      upcoming={upcomingResult.data ?? []}
      allEvents={allEventsResult.data ?? []}
      schedule={scheduleResult.data ?? []}
    />
  );
}
