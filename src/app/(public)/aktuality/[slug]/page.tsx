import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/server";
import { assertLoaded } from "@/lib/supabase/query";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticleDetail from "./ArticleDetail";
import type { MatchData } from "./ArticleDetail";
import type { Database } from "@/types/database";
import { renderArticleHtml } from "@/lib/article-html";

export const revalidate = 3600;

// Empty list = pages are rendered on first visit and then cached; without this export the route is never cached.
export function generateStaticParams() {
  return [];
}

type ArticleRow = Database["public"]["Tables"]["articles"]["Row"];
type ArticleImageRow = Database["public"]["Tables"]["article_images"]["Row"];

interface ArticleWithImages extends ArticleRow {
  article_images: ArticleImageRow[];
}

interface Props {
  params: Promise<{ slug: string }>;
}

const getArticle = cache(async (slug: string): Promise<ArticleWithImages | null> => {
  const supabase = createPublicClient();
  const result = await supabase
    .from("articles")
    .select("*, article_images(id, url, alt, sort_order)")
    .eq("slug", slug)
    .eq("published", true)
    .is("deleted_at", null)
    .limit(1);

  // Throw on errors so a DB outage is never cached as a 404
  assertLoaded("aktuality/[slug]", { article: result });
  const { data } = result;

  if (!data || data.length === 0) return null;
  return data[0] as unknown as ArticleWithImages;
});

async function getMatchData(articleId: string): Promise<MatchData | null> {
  const supabase = createPublicClient();

  const matchResult = await supabase
    .from("match_results")
    .select("id, date, opponent, score_home, score_away, is_home, competition, season, halftime_home, halftime_away, venue, video_url, opponent_scorers, opponent_cards, round, referee, delegate, spectators, match_number, match_type")
    .eq("article_id", articleId)
    .is("deleted_at", null)
    .maybeSingle();

  assertLoaded("aktuality/[slug]", { match: matchResult });
  const match = matchResult.data;
  if (!match) return null;

  const [lineupsResult, scorersResult, cardsResult, oppLineupResult, oppScorersResult, oppCardsResult] = await Promise.all([
    supabase
      .from("match_lineups")
      .select("player_id, is_starter, is_captain, number, players(name)")
      .eq("match_id", match.id),
    supabase
      .from("match_scorers")
      .select("player_id, goals, minute, is_penalty, players(name)")
      .eq("match_id", match.id)
      .order("minute", { ascending: true, nullsFirst: false }),
    supabase
      .from("match_cards")
      .select("player_id, card_type, minute, players(name)")
      .eq("match_id", match.id)
      .order("minute", { ascending: true, nullsFirst: false }),
    supabase
      .from("match_opponent_lineup")
      .select("name, number, position, is_starter, is_captain")
      .eq("match_id", match.id),
    supabase
      .from("match_opponent_scorers")
      .select("name, minute, is_penalty")
      .eq("match_id", match.id)
      .order("minute", { ascending: true, nullsFirst: false }),
    supabase
      .from("match_opponent_cards")
      .select("name, card_type, minute")
      .eq("match_id", match.id)
      .order("minute", { ascending: true, nullsFirst: false }),
  ]);

  assertLoaded("aktuality/[slug]", {
    lineups: lineupsResult, scorers: scorersResult, cards: cardsResult,
    oppLineup: oppLineupResult, oppScorers: oppScorersResult, oppCards: oppCardsResult,
  });

  return {
    ...match,
    lineups: (lineupsResult.data ?? []).map((l) => ({
      playerName: (l.players as unknown as { name: string })?.name ?? "",
      is_starter: l.is_starter,
      is_captain: l.is_captain,
      number: l.number,
    })),
    scorers: (scorersResult.data ?? []).map((s) => ({
      playerName: (s.players as unknown as { name: string })?.name ?? "",
      goals: s.goals,
      minute: s.minute,
      is_penalty: s.is_penalty,
    })),
    cards: (cardsResult.data ?? []).map((c) => ({
      playerName: (c.players as unknown as { name: string })?.name ?? "",
      card_type: c.card_type,
      minute: c.minute,
    })),
    opponentLineup: (oppLineupResult.data ?? []).map((p) => ({
      name: p.name,
      number: p.number,
      position: p.position,
      is_starter: p.is_starter,
      is_captain: p.is_captain,
    })),
    opponentScorers: (oppScorersResult.data ?? []).map((s) => ({
      name: s.name,
      minute: s.minute,
      is_penalty: s.is_penalty,
    })),
    opponentCards: (oppCardsResult.data ?? []).map((c) => ({
      name: c.name,
      card_type: c.card_type,
      minute: c.minute,
    })),
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticle(slug);

  if (!article) return { title: "Článek nenalezen" };

  const ogImage = article.article_images?.sort(
    (a: ArticleImageRow, b: ArticleImageRow) => a.sort_order - b.sort_order
  )[0]?.url;

  return {
    title: article.title,
    description: article.summary || undefined,
    openGraph: {
      title: `${article.title} | TJ Dolany`,
      description: article.summary || undefined,
      type: "article",
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await getArticle(slug);

  if (!article) notFound();

  const supabase = createPublicClient();
  const [matchData, { data: teamsData }] = await Promise.all([
    getMatchData(article.id),
    supabase.from("teams").select("keywords, logo_url").order("name"),
  ]);

  const teams = (teamsData ?? []) as { keywords: string[]; logo_url: string | null }[];
  const contentHtml = renderArticleHtml(article.content);

  return <ArticleDetail article={article} contentHtml={contentHtml} matchData={matchData} teams={teams} />;
}
