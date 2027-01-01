import { cache } from "react";
import { createPublicClient, createServiceClient } from "@/lib/supabase/server";
import { toPublicPlayer } from "@/lib/public-players";
import { notFound } from "next/navigation";
import { z } from "zod";
import { assertLoaded } from "@/lib/supabase/query";
import type { Metadata } from "next";
import { getSeasonForDate } from "@/lib/utils";
import PlayerDetailClient from "./PlayerDetailClient";

export const revalidate = 3600;

// Empty list = pages are rendered on first visit and then cached; without this export the route is never cached.
export function generateStaticParams() {
  return [];
}

// Cached so generateMetadata and the page share a single players query per request.
const getPlayer = cache(async (id: string) => {
  if (!z.guid().safeParse(id).success) return null;
  const service = await createServiceClient();
  const result = await service.from("players").select("*").eq("id", id).eq("active", true).maybeSingle();
  // Throw on errors so a DB outage is never cached as a 404
  assertLoaded("tym/[id]", { player: result });
  return result.data ? toPublicPlayer(result.data) : null;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const player = await getPlayer(id);

  if (!player) return { title: "Hráč nenalezen" };

  return {
    title: `${player.name} | TJ Dolany`,
    description: `Statistiky hráče ${player.name}`,
    openGraph: player.photo
      ? { images: [{ url: player.photo }], title: `${player.name} | TJ Dolany` }
      : undefined,
  };
}

interface SeasonStats {
  season: string;
  matches: number;
  goals: number;
  yellows: number;
  reds: number;
}

export default async function PlayerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = createPublicClient();

  const player = await getPlayer(id);

  if (!player) notFound();

  // Get all matches this player participated in
  const lineupsResult = await supabase
    .from("match_lineups")
    .select("match_id, is_starter")
    .eq("player_id", id);

  assertLoaded("tym/[id]", { lineups: lineupsResult });
  const matchLineups = lineupsResult.data;

  const matchIds = (matchLineups ?? []).map((l) => l.match_id);

  // Fetch match details, scorers, and cards for these matches
  const [matchesResult, scorersResult, cardsResult] =
    await Promise.all([
      matchIds.length > 0
        ? supabase
            .from("match_results")
            .select("id, date, opponent, score_home, score_away, is_home, season, competition")
            .in("id", matchIds)
            .is("deleted_at", null)
            .order("date", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      supabase
        .from("match_scorers")
        .select("match_id, goals")
        .eq("player_id", id),
      supabase
        .from("match_cards")
        .select("match_id, card_type")
        .eq("player_id", id),
    ]);

  assertLoaded("tym/[id]", { matches: matchesResult, scorers: scorersResult, cards: cardsResult });
  const matchResults = matchesResult.data;
  const scorers = scorersResult.data;
  const cards = cardsResult.data;

  // Build per-match data
  const matchGoals: Record<string, number> = {};
  for (const s of scorers ?? []) {
    matchGoals[s.match_id] = (matchGoals[s.match_id] || 0) + s.goals;
  }
  const matchCards: Record<string, { yellows: number; reds: number }> = {};
  for (const c of cards ?? []) {
    if (!matchCards[c.match_id]) matchCards[c.match_id] = { yellows: 0, reds: 0 };
    if (c.card_type === "yellow") matchCards[c.match_id].yellows++;
    else matchCards[c.match_id].reds++;
  }

  const starterMap: Record<string, boolean> = {};
  for (const l of matchLineups ?? []) {
    starterMap[l.match_id] = l.is_starter;
  }

  // Compute per-season stats
  const seasonStatsMap: Record<string, SeasonStats> = {};
  for (const m of matchResults ?? []) {
    const season = getSeasonForDate(new Date(m.date), m.season);
    if (!seasonStatsMap[season]) {
      seasonStatsMap[season] = { season, matches: 0, goals: 0, yellows: 0, reds: 0 };
    }
    seasonStatsMap[season].matches++;
    seasonStatsMap[season].goals += matchGoals[m.id] || 0;
    seasonStatsMap[season].yellows += matchCards[m.id]?.yellows || 0;
    seasonStatsMap[season].reds += matchCards[m.id]?.reds || 0;
  }

  const seasonStats = Object.values(seasonStatsMap).sort((a, b) =>
    b.season.localeCompare(a.season)
  );

  // Build match history
  const matchHistory = (matchResults ?? []).map((m) => ({
    id: m.id,
    date: m.date,
    opponent: m.opponent,
    score_home: m.score_home,
    score_away: m.score_away,
    is_home: m.is_home,
    season: m.season,
    competition: m.competition,
    goals: matchGoals[m.id] || 0,
    yellows: matchCards[m.id]?.yellows || 0,
    reds: matchCards[m.id]?.reds || 0,
    is_starter: starterMap[m.id] ?? true,
  }));

  // Totals
  const totals = {
    matches: matchHistory.length,
    goals: matchHistory.reduce((s, m) => s + m.goals, 0),
    yellows: matchHistory.reduce((s, m) => s + m.yellows, 0),
    reds: matchHistory.reduce((s, m) => s + m.reds, 0),
  };

  // Fetch training attendance stats
  const service = await createServiceClient();
  const trainingResult = await service
    .from("training_attendance")
    .select("response, trainings!inner(season)")
    .eq("player_id", id);

  assertLoaded("tym/[id]", { training: trainingResult });
  const trainingAttendance = trainingResult.data;

  // Group training stats by season
  const trainingStatsMap: Record<string, { jde: number; nejde: number; neodpovedel: number; total: number }> = {};
  for (const a of trainingAttendance ?? []) {
    const trainingSeason = (a.trainings as unknown as { season: string | null })?.season || "Bez sezóny";
    if (!trainingStatsMap[trainingSeason]) {
      trainingStatsMap[trainingSeason] = { jde: 0, nejde: 0, neodpovedel: 0, total: 0 };
    }
    trainingStatsMap[trainingSeason].total++;
    if (a.response === "jde") trainingStatsMap[trainingSeason].jde++;
    else if (a.response === "nejde") trainingStatsMap[trainingSeason].nejde++;
    else trainingStatsMap[trainingSeason].neodpovedel++;
  }

  const trainingStats = Object.entries(trainingStatsMap).map(([season, stats]) => ({
    season,
    ...stats,
    rate: stats.total > 0 ? Math.round((stats.jde / stats.total) * 100) : 0,
  })).sort((a, b) => b.season.localeCompare(a.season));

  const trainingTotals = {
    jde: trainingStats.reduce((s, t) => s + t.jde, 0),
    nejde: trainingStats.reduce((s, t) => s + t.nejde, 0),
    neodpovedel: trainingStats.reduce((s, t) => s + t.neodpovedel, 0),
    total: trainingStats.reduce((s, t) => s + t.total, 0),
  };

  return (
    <PlayerDetailClient
      player={player}
      seasonStats={seasonStats}
      matchHistory={matchHistory}
      totals={totals}
      trainingStats={trainingStats}
      trainingTotals={trainingTotals}
    />
  );
}
