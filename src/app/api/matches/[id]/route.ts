import { NextRequest, NextResponse } from "next/server";
import { revalidatePublicPages } from "@/lib/revalidate";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getStaffUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { recomputeSeasonStats, getSeasonForDate } from "@/lib/stats";
import { z } from "zod";

const updateSchema = z.object({
  date: z.string().optional(),
  opponent: z.string().min(1).optional(),
  score_home: z.number().optional(),
  score_away: z.number().optional(),
  is_home: z.boolean().optional(),
  competition: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
  summary_title: z.string().nullable().optional(),
  season: z.string().nullable().optional(),
  halftime_home: z.number().nullable().optional(),
  halftime_away: z.number().nullable().optional(),
  venue: z.string().nullable().optional(),
  video_url: z.string().nullable().optional(),
  opponent_scorers: z.string().nullable().optional(),
  opponent_cards: z.string().nullable().optional(),
  round: z.string().nullable().optional(),
  referee: z.string().nullable().optional(),
  delegate: z.string().nullable().optional(),
  spectators: z.number().nullable().optional(),
  match_number: z.string().nullable().optional(),
  match_type: z.enum(["mistrovsky", "pratelsky"]).optional(),
  lineup: z.array(z.object({ player_id: z.string(), is_starter: z.boolean().default(true), is_captain: z.boolean().default(false), number: z.number().nullable().optional() })).optional(),
  scorers: z.array(z.object({ player_id: z.string(), goals: z.number().default(1), minute: z.number().nullable().optional(), is_penalty: z.boolean().default(false) })).optional(),
  cards: z.array(z.object({ player_id: z.string(), card_type: z.enum(["yellow", "red"]), minute: z.number().nullable().optional() })).optional(),
  images: z.array(z.object({ url: z.string(), alt: z.string().nullable().optional() })).optional(),
  opponent_scorers_data: z.array(z.object({ name: z.string(), minute: z.number().nullable().optional(), is_penalty: z.boolean().default(false) })).optional(),
  opponent_cards_data: z.array(z.object({ name: z.string(), card_type: z.enum(["yellow", "red"]), minute: z.number().nullable().optional() })).optional(),
  opponent_lineup: z.array(z.object({ name: z.string(), number: z.number().nullable().optional(), position: z.string().nullable().optional(), is_starter: z.boolean().default(true), is_captain: z.boolean().default(false) })).optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: match, error } = await supabase
    .from("match_results")
    .select("*, match_lineups(player_id, is_starter, is_captain, number, players(id, name)), match_scorers(player_id, goals, minute, is_penalty, players(id, name)), match_cards(player_id, card_type, minute, players(id, name)), match_images(url, alt, sort_order), match_opponent_scorers(name, minute, is_penalty), match_opponent_cards(name, card_type, minute), match_opponent_lineup(name, number, position, is_starter, is_captain)")
    .eq("id", id)
    .single();

  if (error) {
    return NextResponse.json({ error: "Zápas nenalezen" }, { status: 404 });
  }

  return NextResponse.json(match);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await getStaffUser(supabase);
  if (!user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { lineup, scorers, cards, images, opponent_scorers_data, opponent_cards_data, opponent_lineup, ...data } = parsed.data;

  const admin = await createServiceClient();

  // Capture the pre-update season so stats for the OLD season get rebuilt too
  // when a match moves seasons (via season field or a date across the Aug boundary).
  const { data: prevMatch } = await admin
    .from("match_results")
    .select("date, season, score_home, score_away, match_lineups(player_id)")
    .eq("id", id)
    .single();

  if (Object.keys(data).length > 0) {
    const { error } = await admin
      .from("match_results")
      .update(data)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  if (lineup !== undefined) {
    await admin.from("match_lineups").delete().eq("match_id", id);
    if (lineup.length > 0) {
      const lineupRows = lineup.map((l) => ({
        match_id: id,
        player_id: l.player_id,
        is_starter: l.is_starter,
        is_captain: l.is_captain,
        number: l.number ?? null,
      }));
      const { error: lineupError } = await admin
        .from("match_lineups")
        .insert(lineupRows);
      if (lineupError) {
        return NextResponse.json({ error: lineupError.message }, { status: 500 });
      }
    }
  }

  if (scorers !== undefined) {
    await admin.from("match_scorers").delete().eq("match_id", id);
    if (scorers.length > 0) {
      const scorerRows = scorers.map((s) => ({
        match_id: id,
        player_id: s.player_id,
        goals: s.goals,
        minute: s.minute ?? null,
        is_penalty: s.is_penalty,
      }));
      const { error: scorerError } = await admin
        .from("match_scorers")
        .insert(scorerRows);
      if (scorerError) {
        return NextResponse.json({ error: scorerError.message }, { status: 500 });
      }
    }
  }

  if (cards !== undefined) {
    await admin.from("match_cards").delete().eq("match_id", id);
    if (cards.length > 0) {
      const cardRows = cards.map((c) => ({
        match_id: id,
        player_id: c.player_id,
        card_type: c.card_type,
        minute: c.minute ?? null,
      }));
      const { error: cardError } = await admin
        .from("match_cards")
        .insert(cardRows);
      if (cardError) {
        return NextResponse.json({ error: cardError.message }, { status: 500 });
      }
    }
  }

  if (images !== undefined) {
    await admin.from("match_images").delete().eq("match_id", id);
    if (images.length > 0) {
      const imageRows = images.map((img, i) => ({
        match_id: id,
        url: img.url,
        alt: img.alt ?? null,
        sort_order: i,
      }));
      await admin.from("match_images").insert(imageRows);
    }
  }

  if (opponent_scorers_data !== undefined) {
    await admin.from("match_opponent_scorers").delete().eq("match_id", id);
    if (opponent_scorers_data.length > 0) {
      await admin.from("match_opponent_scorers").insert(
        opponent_scorers_data.map((s) => ({ match_id: id, name: s.name, minute: s.minute ?? null, is_penalty: s.is_penalty }))
      );
    }
  }

  if (opponent_cards_data !== undefined) {
    await admin.from("match_opponent_cards").delete().eq("match_id", id);
    if (opponent_cards_data.length > 0) {
      await admin.from("match_opponent_cards").insert(
        opponent_cards_data.map((c) => ({ match_id: id, name: c.name, card_type: c.card_type, minute: c.minute ?? null }))
      );
    }
  }

  if (opponent_lineup !== undefined) {
    await admin.from("match_opponent_lineup").delete().eq("match_id", id);
    if (opponent_lineup.length > 0) {
      await admin.from("match_opponent_lineup").insert(
        opponent_lineup.map((p) => ({ match_id: id, name: p.name, number: p.number ?? null, position: p.position ?? null, is_starter: p.is_starter, is_captain: p.is_captain }))
      );
    }
  }

  // Return updated match with relations
  const { data: updated } = await admin
    .from("match_results")
    .select("*, match_lineups(player_id, is_starter, is_captain, number, players(id, name)), match_scorers(player_id, goals, minute, is_penalty, players(id, name)), match_cards(player_id, card_type, minute, players(id, name)), match_images(url, alt, sort_order), match_opponent_scorers(name, minute, is_penalty), match_opponent_cards(name, card_type, minute), match_opponent_lineup(name, number, position, is_starter, is_captain)")
    .eq("id", id)
    .single();

  if (updated) {
    // Auto-assign match number when a result is entered for the first time.
    // Older matches with a result but no number must stay unnumbered.
    // Includes 0:0 results (detected by lineup presence)
    const hasLineup = updated.match_lineups && updated.match_lineups.length > 0;
    const hasResult = updated.score_home > 0 || updated.score_away > 0 || hasLineup;
    const hadResult = !!prevMatch && (prevMatch.score_home > 0 || prevMatch.score_away > 0 || prevMatch.match_lineups.length > 0);
    if (!updated.match_number && hasResult && !hadResult) {
      const { data: maxRow } = await admin
        .from("match_results")
        .select("match_number")
        .not("match_number", "is", null)
        .is("deleted_at", null)
        .order("match_number", { ascending: false })
        .limit(1)
        .single();
      const currentMax = maxRow?.match_number ? parseInt(maxRow.match_number) : 2173;
      const nextNumber = (isNaN(currentMax) ? 2173 : currentMax) + 1;
      await admin
        .from("match_results")
        .update({ match_number: nextNumber.toString() })
        .eq("id", id);
      updated.match_number = nextNumber.toString();
    }

    await logAudit(admin, { userId: user.id, userEmail: user.email ?? "", action: "update", entityType: "match", entityId: id, entityTitle: `${updated.is_home ? "TJ Dolany" : updated.opponent} vs ${updated.is_home ? updated.opponent : "TJ Dolany"}` });

    // The linked article is left alone: it may be hand-edited. Use the refresh
    // button (POST /publish) to regenerate it.
  }

  if (updated) {
    // Recompute both the new season and (if it changed) the old one, so a match
    // that moved seasons is un-counted from where it left. Awaited so serverless
    // doesn't freeze the work; errors logged, not silently swallowed.
    const seasons = new Set<string>();
    seasons.add(getSeasonForDate(new Date(updated.date), updated.season));
    if (prevMatch) seasons.add(getSeasonForDate(new Date(prevMatch.date), prevMatch.season));
    for (const season of seasons) {
      try {
        await recomputeSeasonStats(admin, season);
      } catch (e) {
        console.error(`recomputeSeasonStats failed for season ${season}:`, e);
      }
    }
  }

  revalidatePublicPages();
  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await getStaffUser(supabase);
  if (!user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const admin = await createServiceClient();

  const { data: match } = await admin.from("match_results").select("opponent, is_home, date, season").eq("id", id).single();

  await admin.from("match_results").update({ deleted_at: new Date().toISOString() }).eq("id", id);

  if (match) {
    const season = getSeasonForDate(new Date(match.date), match.season);
    try {
      await recomputeSeasonStats(admin, season);
    } catch (e) {
      console.error(`recomputeSeasonStats failed for season ${season}:`, e);
    }
  }

  const title = match ? `${match.is_home ? "TJ Dolany" : match.opponent} vs ${match.is_home ? match.opponent : "TJ Dolany"}` : null;
  await logAudit(admin, { userId: user.id, userEmail: user.email ?? "", action: "delete", entityType: "match", entityId: id, entityTitle: title });

  revalidatePublicPages();
  return NextResponse.json({ success: true });
}
