# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Website for **TJ Dolany** football club (Dolany u Jaroměře, Czech Republic). All UI text is in **Czech**. The site has a public-facing part and an admin panel for 2-3 content managers. Production domain: tjdolany.net. Deployed via Git → GitHub → Vercel (auto-deploy).

## Commands

```bash
npm run dev          # Next.js dev server with Turbopack
npm run build        # Production build
npm run lint         # ESLint
npx tsc --noEmit     # Type-check without emitting
```

No test framework is configured.

### Supabase migrations

Project is linked to Supabase ref `qntvgaruysxgivospeoi`. Run migrations from `supabase/migrations/`:

```bash
# bash / git bash
SUPABASE_ACCESS_TOKEN=... npx supabase db query --linked -f supabase/migrations/025_xxx.sql

# PowerShell (this repo's default shell on Windows)
$env:SUPABASE_ACCESS_TOKEN="..."; npx supabase db query --linked -f supabase/migrations/025_xxx.sql
```

**Supabase dashboard access:** organization `tj-dolany` (Free plan), project `tjdolany` (ref `qntvgaruysxgivospeoi`). Log in via **Continue with GitHub** → the club GitHub account, which itself signs in with Google as `tjdolany@gmail.com`. If the CLI token fails (e.g. 401), run the migration manually in the SQL editor: https://supabase.com/dashboard/project/qntvgaruysxgivospeoi/sql/new (this is how 029 was applied).

### Windows / PowerShell notes

The repo runs on Windows; the default shell is PowerShell. When invoking CLI tools:

- Set env vars with `$env:NAME="value"` (per-process) — not bash-style `NAME=value cmd`.
- Chain commands with `;` and `if ($?) { ... }` — `&&` / `||` are not available in PowerShell 5.1.
- `npm`, `npx`, `vercel`, `supabase` work the same as on Unix.

## Tech Stack

- **Next.js 16** (App Router), React 19, TypeScript strict
- **Supabase** — database (PostgreSQL), auth, storage (hosted instance `qntvgaruysxgivospeoi`)
- **Tailwind CSS v4** — uses `@theme` directive in `globals.css` (not tailwind.config)
- **Zod** — server-side validation on all API routes
- **Sharp** — server-side image optimization (WebP, resize)
- **Resend** — transactional email (rental request notifications, calendar backup)
- **PDFKit** — server-side PDF generation (calendar backup)
- **isomorphic-dompurify** — HTML sanitization for markdown-rendered content (SSR-safe, works on server and client)
- **Framer Motion** — animations, **Lucide React** — icons, **Marked** — Markdown rendering

## Architecture

### Routing Layout

- `src/app/(public)/` — public pages with Header/Footer layout
  - `aktuality/` — articles listing + `[slug]` detail
  - `tym/` — squad, match results, league table, player stats, season draws + `[id]` player detail
  - `plan-akci/` — upcoming events + interactive calendar with weekly schedule
  - `o-klubu/` — club history, sokolovna, board, contact, map
- `src/app/admin/` — admin panel with sidebar (desktop: fixed left sidebar, mobile: hamburger menu with slide-out drawer), protected by Supabase Auth + middleware redirect to `/login`
- `src/app/api/` — REST endpoints; all mutations require authenticated session
- `src/app/login/` — auth page

### Client/Server Component Pattern

Server pages (`page.tsx`) fetch data from Supabase, then pass serializable data to client components (`*Client.tsx`) that live alongside them. Example: `tym/page.tsx` → `tym/TymClient.tsx`. Public pages use `revalidate = 3600` (1 hour) for ISR — admin mutations call `revalidatePublicPages()` from `src/lib/revalidate.ts` to invalidate the cache immediately. **Public pages must use `createPublicClient()`** (or `createServiceClient()` with explicit filters) — the cookie-based `createClient()` makes the route dynamic and silently disables caching. Dynamic routes (`[slug]`, `[id]`) also need `generateStaticParams()`. Check query errors with `assertLoaded()` so a DB outage is not cached as an empty page or 404.

`TymClient.tsx` is the orchestrator for the tým page — it renders the squad section inline and lazy-loads heavy sub-sections via `next/dynamic`: `MatchResultsSection.tsx`, `PlayerStatistics.tsx`, `LeagueTable.tsx`.

### Supabase Clients

`src/lib/supabase/server.ts` exports two factories:
- `createClient()` — anon key, cookie-based auth (server components & API routes)
- `createServiceClient()` — service role key (admin writes that bypass RLS)

`src/lib/supabase/client.ts` — browser client for client components.

### Middleware (proxy)

`src/proxy.ts` (Next 16 renamed the `middleware` file convention to `proxy`; exports `proxy`, not `middleware`) refreshes Supabase auth session on every request. Auth check (`getUser()`) only runs for `/admin/*` paths — public pages skip it for performance. Unauthenticated users on `/admin/*` are redirected to `/login`. Does **not** enforce role — role checks live in API routes (`requireAdmin()` in `src/lib/auth.ts`) and in the admin layout (loads role, passes to `AdminRoleProvider`).

### Role-based permissions

Two roles in `public.profiles.role`: `admin` | `editor`.

- **Editor** — full CRUD on content (articles, players, matches, calendar, weekly schedule, trainings, kronika, teams, galleries), read-only on audit log, can restore from trash.
- **Admin** — everything editor can do, plus: user management (`/admin/users`), approve/reject/delete rental requests, permanently delete from trash.

Enforcement layers:

1. **API routes** — admin-only endpoints call `requireAdmin()` from `src/lib/auth.ts` (returns 403 early). Regular authenticated endpoints use `getSession()` or `getStaffUser(supabase)` — never bare `supabase.auth.getUser()`, which also accepts accounts without a `profiles` row. Admin-only endpoints today: `POST/PATCH/DELETE /api/users/*`, `POST /api/users/[id]/reset-password`, `PUT/DELETE /api/rental-requests/[id]`, `DELETE /api/trash/[id]`.
2. **Client UI** — `useIsAdmin()` / `useAdminSession()` from `src/components/admin/AdminRoleContext` hide admin-only actions. Sidebar `NAV` items with `adminOnly: true` are filtered out for editors.
3. **Database RLS** — migration 024 tightened `profiles`: authenticated users can SELECT all and UPDATE only their own row; role/insert/delete is funnelled through service_role API routes. Other admin tables still use blanket `authenticated` policies — defense-in-depth for admin-only operations relies on app-level `requireAdmin()`, not RLS.

Invariants enforced in app code:
- Cannot demote the last admin to editor.
- Cannot delete the last admin.
- Cannot delete your own account.

### Password reset

Supabase's built-in SMTP is not configured — all auth emails go through Resend.

- **Admin-initiated** (`/admin/users` → „Reset hesla") — `POST /api/users/[id]/reset-password` generates a recovery link via `supabase.auth.admin.generateLink({ type: 'recovery' })`, then `sendPasswordResetEmail()` sends it.
- **Self-serve** (`/forgot-password`) — `POST /api/auth/request-reset` (public, rate-limited 5/hour/IP), always returns success to avoid leaking whether an email is registered.
- **Reset page** (`/reset-password`) — handles both PKCE (`?code=`, exchanged via `exchangeCodeForSession`) and legacy hash (`#access_token=&type=recovery`, picked up automatically by supabase-js). Calls `auth.updateUser({ password })` then signs out and redirects to `/login`.

Requires `https://tjdolany.net/reset-password` in Supabase Auth → URL Configuration (allowed redirect URLs), and Resend domain verification for tjdolany.net before emails can reach arbitrary recipients.

### Admin Pages

- **Plán akcí** (`/admin/events`) — 3 tabs: calendar events (form stays in `page.tsx`), weekly schedule (extracted `ScheduleTab.tsx`, valid_from/valid_to date ranges), rental requests (extracted `RentalRequestsTab.tsx`, approve/reject workflow)
- **Zápasy** (`/admin/matches`) — 3 tabs: match results (lineup, scorers, cards, images, publish-to-article — form stays in `page.tsx`), season draws (extracted `DrawsTab.tsx`), league standings (extracted `StandingsTab.tsx`). Each extracted tab is a self-contained component that owns its state and API calls.
- **Hráči** (`/admin/players`) — table layout grouped by position (collapsible), stats from match data, active/inactive filter tabs. Players have `aliases` (text[]) for alternative name matching in imports (e.g., "Jirka Berger" → "Jiří Berger").
- **Články** (`/admin/articles`) — article CRUD with markdown editor, image upload, editable publish date
- **Uživatelé** (`/admin/users`) — admin-only. Create new user (email, name, role, initial password, optional email invite), inline role change, admin-triggered password reset, delete. Last admin protected from demotion/deletion; self-delete blocked.
- **Historie změn** (`/admin/audit`) — chronological audit log, filterable by entity type
- **Koš** (`/admin/trash`) — soft-deleted items with restore and permanent delete, 30-day countdown

### Admin Form UX Pattern

All admin forms follow a consistent save/cancel pattern:
- **Edit mode**: "Uložit" saves and stays in form, shows green "Uloženo" confirmation. Any field change clears the message.
- **New mode**: "Uložit" saves and closes the form (resets).
- **Zrušit**: Always exits editing and closes the form.
- Implementation: `saved` state + `updateXxxForm()` wrapper that calls `setSaved(false)` before `setForm()`.

### API Route Pattern

Each resource has `src/app/api/{resource}/route.ts` (GET list, POST create) and `src/app/api/{resource}/[id]/route.ts` (GET one, PUT update, DELETE). All mutations:
1. Validate with Zod schemas
2. Check auth via `getStaffUser(supabase)` from `src/lib/auth.ts` (never bare `supabase.auth.getUser()`)
3. Use `createServiceClient()` for DB operations
4. Log via `logAudit()` after successful mutation
5. Call `revalidatePublicPages()` to invalidate ISR cache

Exception: `POST /api/rental-requests` is public (no auth) with rate limiting shared across instances via the database (`src/lib/rate-limit.ts`, migration 030).

### Audit Logging

`src/lib/audit.ts` — `logAudit(supabase, { userId, userEmail, action, entityType, entityId, entityTitle })` called from all API routes on create/update/delete/restore. Actions: `create`, `update`, `delete`, `restore`. Entity types: `article`, `match`, `calendar_event`, `player`. Failures are caught silently (never breaks the main operation).

### Soft Delete & Trash

Articles, matches, and calendar events use soft delete (`deleted_at` TIMESTAMPTZ column). Players use hard delete.
- All GET queries filter `.is("deleted_at", null)` to exclude deleted items
- DELETE handlers set `deleted_at = now()` instead of removing rows
- Trash API (`/api/trash`) aggregates all soft-deleted items across tables
- Restore sets `deleted_at = null`, permanent delete removes row + related data

### Match Form Logic

The match form uses "Domácí" and "Hosté" fields instead of a separate "Soupeř" + "Hrajeme doma" checkbox. If "Domácí" contains "Dolany" → `is_home = true`. Venue auto-fills with the home team name. **Only home matches create calendar events** (event_type "zapas"), and only if no "Dolany - …" match event exists within ±12 h. A match number is auto-assigned only when a result is entered for the first time; autumn 2025 matches are intentionally unnumbered (the sequence starts at 2174 in spring 2026). The calendar and admin events page filter out away matches.

### Publish-to-Article Flow

`POST /api/matches/[id]/publish` converts a match into a markdown article: generates title ("Dolany - Opponent 2:1"), body with lineup/scorers/cards (both Dolany and opponent)/summary/video, syncs match images to article images, and links via `match_results.article_id`. **Saving a match (`PUT`) never touches the linked article** — it may be hand-edited; only this endpoint (green "Aktualizovat článek" button) regenerates it. After publishing, a share dialog offers Facebook sharing and link copying.

### Facebook Share

Published articles and matches show a share button (Share2 icon) that opens a dialog with:
- "Sdílet na Facebook" — opens Facebook sharer with article URL + pre-filled quote ending with "Celý článek na tjdolany.net"
- "Kopírovat odkaz" — copies production URL to clipboard

Articles have OG meta tags (`og:title`, `og:description`, `og:image`) for rich Facebook previews.

### JSON-LD

A single `SportsOrganization` JSON-LD block lives in the root `layout.tsx` `<head>` — applies to all pages. Contains name, address (Dolany 98, 552 01), geo coordinates, email (`tjdolany@seznam.cz`), phone, URL. Do not duplicate in individual page components.

### Match Report Parser

`src/lib/match-parser.ts` — pure regex parser that takes text copied from the district FA website and returns structured data (date, time, round, competition, teams, score, halftime, goals with minutes, lineups with jersey numbers/positions/cards, referee, venue, spectators). The admin match form has a "Vložit zápis" textarea that calls `parseMatchReport()` and pre-fills all fields. Key design: lineups are parsed BEFORE goals so goal side (home/away) can be determined by cross-referencing scorer names against lineup names. Penalty auto-detection is disabled (two-column text linearization makes it unreliable).

### Match Numbers

`match_results.match_number` is the club's running match counter (text, e.g. "2186"), chronological across seasons — first numbered match is 2174 (jaro 2026). The PUT/POST `/api/matches` handlers auto-assign `max + 1` when a match has a result (score or lineup) and **no** number. The report parser never yields a number, so `handlePasteReport` keeps the existing `form.match_number` — re-importing a report must never clear it (that used to renumber matches). If numbers get out of order, fix them directly in the DB by date order.

### Season/Half Filter

`src/components/ui/SeasonHalfFilter.tsx` — the one filter UI for season-based lists: two compact multi-select dropdowns (sezóny + Podzim/Jaro); a list item matches when both its season and half are selected. `useSeasonHalfFilter(storageKey)` persists the selection in localStorage (admin Zápasy, Tréninky); public `/tym` (MatchResultsSection, PlayerStatistics) uses the component with local state and passes only seasons that have data. Don't add rows of season/half buttons — use this component (single-season contexts like the standings tab use a plain `<select>`).

### Public Page Data Loading

Homepage and `/tym` wrap every Supabase query in `queryWithRetry(label, () => query)` from `src/lib/supabase/query.ts` (retries once, logs `[supabase] label failed` to Vercel runtime logs). Critical results go through `assertLoaded()`, which throws → `src/app/(public)/error.tsx` ("Nepodařilo se načíst data" + reload) instead of silently rendering empty sections.

### Match Calendar (ICS)

`GET /api/calendar/zapasy.ics` — webcal subscription feed of all non-deleted matches (home/away, league/friendly) from 60 days back; `GET /api/calendar/zapas/[id]` — single match download. Built by `src/lib/ics.ts`; UID `match-<id>@tjdolany.net` is stable so subscribed calendars update events instead of duplicating. UI: `CalendarSubscribe.tsx` + icon on upcoming rows in `MatchResultsSection`.

### Visitor Counter

Footer `VisitorCounter` → `/api/visits` (POST once per browser session records, GET reads; counts today / 7 days / 30 days / total). Table `site_visits` (migration 029, service-role only) stores one row per day per `HMAC(day|ip|user-agent)` keyed with the service role key — no cookies, no IPs stored; bot user-agents skipped.

### Match Opponent Data

Opponent match data stored in structured tables (not free text):
- `match_opponent_lineup` — name, number, position, is_starter, is_captain
- `match_opponent_scorers` — name, minute, is_penalty
- `match_opponent_cards` — name, card_type, minute

Legacy free-text fields `opponent_scorers` and `opponent_cards` on `match_results` still exist as fallback. Also `video_url` for YouTube embeds.

### Team Logos

`src/lib/team-logos.ts` maps opponent names to logo files in `public/logos/`. `getTeamLogo(opponentName)` does keyword matching. `DOLANY_LOGO` = `/logo.png`. Logos rendered with `object-contain` (not `rounded-full`) to preserve shield/crest shapes.

### YouTube Video Embed

`ArticleDetail.tsx` renders article content that was **parsed + sanitized on the server**: `page.tsx` calls `renderArticleHtml()` from `src/lib/article-html.ts` (marked → DOMPurify → YouTube-embed replacement) and passes ready HTML via the `contentHtml` prop. This keeps `marked` + `isomorphic-dompurify` out of the client bundle. DOMPurify allows `iframe` so YouTube URLs become responsive `aspect-video` embeds. `ArticleDetail` is a client component only for the interactive gallery/match header — it no longer parses markdown.

### Player Season Stats (Pre-aggregated)

`player_season_stats` table holds pre-computed per-player per-season per-half (podzim/jaro) statistics: matches, goals, yellows, reds. Recomputed automatically when matches are created/updated/deleted via `recomputeSeasonStats()` from `src/lib/stats.ts`. Homepage and tým page read from this table instead of scanning all `match_lineups`/`match_scorers`/`match_cards` rows.

`POST /api/stats/recompute` — authenticated endpoint that recomputes all seasons (one-time backfill or manual refresh).

**Friendly matches never count.** `recomputeSeasonStats()` only pulls `match_results` where `match_type = 'mistrovsky'` — `pratelsky` (přípravné/friendly) matches never contribute to `player_season_stats`, regardless of season. Same rule on the homepage's "poslední zápas / forma" widget (`src/app/(public)/page.tsx`) — its `match_results` query also filters `match_type = 'mistrovsky'`. Friendlies still show up in the `/tym` match history list and get their own article/score header like any other match — they're just excluded from anything that aggregates results into stats or team form.

### Database Types

Manually maintained in `src/types/database.ts` (not auto-generated from Supabase CLI). Must be updated when DB schema changes.

### Key Tables

`articles`, `article_images`, `players`, `player_season_stats`, `calendar_events`, `weekly_schedule`, `rental_requests`, `match_results`, `match_lineups`, `match_scorers`, `match_cards`, `match_images`, `match_opponent_lineup`, `match_opponent_scorers`, `match_opponent_cards`, `season_draws`, `league_standings`, `photo_albums`, `photos`, `profiles`, `audit_log`, `trainings`, `training_attendance`, `teams`

### Migrations

SQL migrations in `supabase/migrations/` (001–031). Run via Supabase CLI: `SUPABASE_ACCESS_TOKEN=... npx supabase db query --linked -f path/to/file.sql`. Project is linked to ref `qntvgaruysxgivospeoi`. Schema is SQL-first, not ORM-generated.

Migration status: **026** (trigger blocking `profiles.role` self-escalation) — ✅ applied to prod. **027** (restrict content writes to `service_role` + `deleted_at` on public SELECT) — ✅ applied to prod (2026-07-02). **028** (`app_settings` / active season) — ✅ applied to prod. **029** (`site_visits` visitor counter) — ✅ applied to prod (2026-09-13, via SQL editor). **030** (no auto-editor profile on signup, no public photo listing, shared rate limiter) — ✅ applied to prod (2027-01-01, via SQL editor). **031** (attendance + birth dates hidden from anon, photo writes via service role only) — ✅ applied to prod (2027-01-01, via SQL editor, after PR #5 was deployed). Anon can read only the granted `players` columns, so **public code must never `select("*")` from `players`**, and a new public column needs an explicit `GRANT SELECT (col) … TO anon`. All content tables now expose exactly: `Auth users can read all …` (SELECT authenticated), `Public can read …` (SELECT public), `Service role can manage …` (ALL service_role) — direct PostgREST writes by editors are blocked; every mutation must go through a `createServiceClient()` API route.

### Active season (admin-controlled)

`app_settings` (singleton row) holds `active_season`. `getActiveSeason(supabase)` in `src/lib/settings.ts` returns it, falling back to the date-based `getSeasonForDate(new Date())` when null. The **homepage** and **/tym** use it for their "current season" (forma, poslední zápas, TOP střelci, tabulka) — so switching it in the admin makes those pages show the new (empty) season without waiting for the August date boundary; old seasons stay in the DB. Admin sets it via the "Aktuální sezóna" card on `/admin` (`ActiveSeasonCard`) → `PUT /api/settings`.

### Image Upload

`src/app/api/upload/route.ts` accepts images (JPEG, PNG, WebP, AVIF, max 5 MB), validates MIME type, resizes via Sharp to WebP (max 1920px, quality 80), uploads to Supabase Storage bucket "photos". The `ImageUploader` component supports drag-and-drop, and has an explicit **bulk select mode** ("Označit" button) where tapping an image toggles selection, with "Vybrat vše" and "Smazat (N)" bulk actions.

### URL Redirects

Legacy routes configured in `next.config.ts`: `/fotbal` → `/tym`, `/sokolovna` → `/plan-akci`, `/budoucnost` → `/plan-akci`, `/akce` → `/plan-akci`, `/historie` → `/o-klubu`, `/o-nas` → `/o-klubu`. (The `/historie` and `/o-nas` page files were deleted — the redirects handle those URLs.)

### Security Headers & CSP

`next.config.ts` `headers()` sets a Content-Security-Policy plus HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy on all routes. The CSP allow-list covers the only third parties the site loads: Supabase (`*.supabase.co` for images/realtime), YouTube (`frame-src`/`img-src`), and Google Maps (`frame-src www.google.com`). It uses `'unsafe-inline'` for script/style (Next injects an inline bootstrap; Tailwind/framer-motion emit inline styles) — **if you add a new external resource (font CDN, analytics, embed), update the CSP or it will be blocked.** `'unsafe-eval'` is added to `script-src` **only in development** (`process.env.NODE_ENV === "development"`) because Turbopack HMR / React dev tooling require `eval()`; production stays strict (React prod never uses eval). Without the dev exception, `npm run dev` breaks all client interactivity.

### Sitemap & Robots

`src/app/sitemap.ts` (static routes + published articles + active players, ISR `revalidate = 3600`) and `src/app/robots.ts` (disallow `/admin`,`/api`,`/login`,`/*-password`; links the sitemap). Both use `NEXT_PUBLIC_SITE_URL`.

### Season helpers (single source)

`getSeasonForDate(date, explicitSeason?)`, `getSeasonHalf(date)`, and `getSeasonList()` live **only** in `src/lib/utils.ts` and are Prague-timezone-safe (`getMonthPrague`/`getYearPrague`). `src/lib/stats.ts` re-exports the first two for backward-compatible imports. Do not reimplement the season/half cutoff inline — the August boundary (`month >= 7`) must stay consistent everywhere. Admin season dropdowns come from `getSeasonList()` (dynamic, always includes the upcoming season).

## Design System

### Heading Hierarchy (consistent across all pages)

- **Nadpis 1** (page subtitle): `<p>` with red bar + uppercase small text, centered — `text-xs font-semibold text-brand-red uppercase tracking-wider` with `<span className="w-1 h-5 bg-brand-red rounded-full" />`
- **Nadpis 2** (page title H1): Large bold, centered — `text-4xl font-extrabold text-text tracking-tight`
- **Nadpis 3** (section H2): Red dash + title, centered — `text-2xl font-bold text-text tracking-tight flex items-center justify-center gap-3` with `<span className="w-8 h-0.5 bg-brand-red rounded-full" />`

### Colors & Theme

- Brand colors: `brand-red` (#C41E3A), `brand-yellow` (#F5C518), `brand-dark` (#111111 warm black, not navy)
- Dark mode is the **default** for new visitors. `data-theme="dark"` attribute on `<html>`, CSS variable overrides in `globals.css` — do NOT use Tailwind `dark:` prefix, it won't work with this setup. Light mode activates only when user explicitly toggles (saved as `localStorage.theme = 'light'`)
- Font: Inter (heading + body), self-hosted via `next/font/google` in `layout.tsx` (no external Google Fonts CDN requests)

### Custom CSS & Components

- Custom CSS classes in `globals.css`: `.glass`, `.card-hover`, `.gradient-text`, `.gradient-border`
- Shared constants in `src/lib/utils.ts`: positions, event types, locations, organizers, date formatters, `CATEGORIES`
- Stat icons in `src/components/ui/StatIcons.tsx`: `JerseyIcon`, `BallIcon`, `YellowCard`, `RedCard`

### Calendar Visual System

- **TYP** (event type): colored vertical bar before event title (`w-0.5 h-3 rounded-full`)
- **MÍSTO** (location): colored circle after event title (`w-1.5 h-1.5 rounded-full`)
- Occupied days (all-day events, matches) have red background tint
- Multi-day events appear on all days in date range

### Section Layout Pattern

All public pages use **alternating section backgrounds** (`bg-surface` / `bg-surface-alt`) for visual separation. Each section is a full-width wrapper with an internal `max-w-7xl` (or `max-w-4xl` for O klubu) container. Between every pair of sections and after the last section, insert a **red gradient divider**: `<div className="h-1 bg-gradient-to-r from-transparent via-brand-red/50 to-transparent" />`.

When optional sections (e.g., Fotogalerie on homepage) are conditionally hidden, the alternation and dividers must adapt — use dynamic className for the next section's background.

### Section Navigation Pattern

Page titles (subtitle + H1) scroll away normally. Only the **nav buttons + red gradient line** stay sticky below the header. Structure:
```jsx
<div className="sticky top-16 z-30 bg-surface-muted/95 backdrop-blur-sm">
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
    {/* nav buttons */}
  </div>
  <div className="h-1 bg-gradient-to-r from-transparent via-brand-red/50 to-transparent" />
</div>
```
On Aktuality, the category/year filter bar is sticky instead of section nav. Sections use `id` attributes and `scroll-mt-28` for proper offset. Button style: `bg-surface border border-border text-text-muted hover:text-text hover:bg-surface-muted`.

### Heading Pattern Exception

Homepage H2 section headings use `font-extrabold` **without** the red bar decoration — the subtitle pattern above them already provides a red indicator. All other page section H2s use the standard red dash + `font-bold` pattern.

## Czech Locale Conventions

- Dates formatted as "15. března 2025", calendar weeks start Monday
- Slug generation strips Czech diacritics to ASCII (`slugify()` in utils)
- Football seasons: "podzim" (Aug-Dec) / "jaro" (Jan-Jul), format "2025/2026"
- Season calculation: month >= 7 (August+) → year is season start; else previous year
- Position values: `brankar`, `obrance`, `zaloznik`, `utocnik`
- Event types: `zapas`, `trenink`, `akce`, `pronajem`, `volne`
- `is_public` means "open to public attendance", NOT "visible in calendar" — all events show in calendar regardless. The public calendar page uses `createServiceClient()` to bypass RLS and fetch all events including private rentals.

### Email System

`src/lib/email.ts` uses Resend to send transactional emails. Currently sends from `onboarding@resend.dev` (temporary until tjdolany.net domain is verified in Resend — then set the `EMAIL_FROM` env var). Always send via `sendEmail()`, which throws on Resend errors. Reply-to is `tjdolany@gmail.com`. Note: public contact email on O klubu page is `tjdolany@seznam.cz` (different from admin/system email). Two email types: new rental request notification (to admin) and approval/rejection notification (to requester). Note: `onboarding@resend.dev` can only send to the Resend account owner's email.

### Rental Request Workflow

Public form on `/plan-akci` → `POST /api/rental-requests` (rate-limited, no auth) → stores in `rental_requests` table + emails admin → admin approves/rejects in `/admin/events` Žádosti tab → approved requests auto-create `calendar_events` entry (with `description` for public events) → requester gets email notification.

Two event types in form:
- **Soukromá akce** (`pronajem`): No title, no description, no "Veřejná" checkbox. Has organizer name + note ("pro administrátora"). Contact always required.
- **Ostatní** (`volne`): Has event name, organizer dropdown (ORGANIZERS + custom), optional "Veřejná" checkbox. When veřejná, shows "Popis akce" field (carries to calendar description on approval). Contact required only for custom organizer.

### Cron Jobs

`src/app/api/cron/calendar-backup/route.ts` — weekly PDF backup of calendar events. Generates a table of current month + next 4 weeks events, sends PDF via Resend to `tjdolany@gmail.com`. Triggered by Vercel Cron (Monday 8:00 UTC, configured in `vercel.json`). Requires `CRON_SECRET` env var for bearer token auth.

### Timezone Handling

All datetimes stored as UTC in TIMESTAMPTZ columns. User is in Europe/Prague (CET +01:00 / CEST +02:00).

**Critical rules — never use bare JS date methods for display:**
- **Never** use `getHours()`/`getMinutes()`/`getDate()`/`getMonth()` — these return UTC on Vercel server during SSR but local time in browser, causing hydration mismatches and wrong times in production.
- **Always** use the Prague-timezone-safe utilities from `src/lib/utils.ts`: `getHoursPrague()`, `getMinutesPrague()`, `formatTimePrague()`, `isMidnightPrague()`, `getDayPrague()`, `getMonthPrague()`, `getYearPrague()`. These use `Intl.DateTimeFormat` with `timeZone: "Europe/Prague"` and work identically on server and client.
- **Always** pass `timeZone: "Europe/Prague"` to `toLocaleDateString()`/`toLocaleTimeString()` calls.
- **Admin forms** must use `toPragueISO(dateStr, timeStr)` from `src/lib/utils.ts` to construct ISO strings with the correct Europe/Prague offset. This function uses `Intl.DateTimeFormat` to detect CET/CEST — never relies on `getTimezoneOffset()` or the browser/server timezone. Never rely on `new Date("...T16:00").toISOString()`.
- **All-day detection**: use `isMidnightPrague(date)` instead of `getHours() === 0 && getMinutes() === 0`.
- **Date-only comparisons** (e.g., calendar day bucketing): use `e.date.slice(0, 10)` string comparison to avoid time-of-day issues.

### Match Gallery & Lightbox

`src/components/public/MatchGallery.tsx` — reusable gallery with hero image, thumbnail strip, and fullscreen lightbox. Features: keyboard nav (←→, Esc), swipe-down-to-close on mobile, mouse wheel navigation, auto-scrolling thumbnails. Used in article detail pages for both match and non-match articles.

## Environment Variables

Required in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon/public key
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (server-only)
- `NEXT_PUBLIC_SITE_URL` — Production URL (https://tjdolany.net)
- `RESEND_API_KEY` — Resend email service API key
- `EMAIL_FROM` — optional sender, e.g. `TJ Dolany <noreply@tjdolany.net>`; set after the domain is verified in Resend (default `onboarding@resend.dev`)
- `CRON_SECRET` — Bearer token for cron job authentication
- `SUPABASE_ACCESS_TOKEN` — Supabase CLI access token (for running migrations)

## Legacy Website

The original tjdolany.net site (2003–2025) is archived as a static site on GitHub Pages: `tjdolany-hub.github.io/tjdolany-legacy/` (repo: `tjdolany-hub/tjdolany-legacy`). All images converted to WebP, HTML converted from windows-1250 to UTF-8. Linked from the "Starý web" section on the O klubu page.
