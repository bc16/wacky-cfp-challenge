# Wacky CFP Challenge

College Football Playoff bracket challenge hosted on GitHub Pages.

## Current hosting

- Frontend: GitHub Pages from `public/`
- Shared accounts/picks/scores: free Supabase project (Auth + Postgres)
- Until Supabase is connected, the site runs in preview mode and saves accounts/picks only in the visitor's browser.

GitHub Pages is static hosting, so it cannot run the Vercel Functions in `api/` by itself. Those files remain in the repo for a later Vercel move.

## Connect the free shared backend

1. Create a free project at https://supabase.com.
2. In Supabase, open **SQL Editor**, paste `supabase/schema.sql`, and run it.
3. In **Authentication → Providers → Email**, disable email confirmation for the simplest signup flow (optional).
4. In **Project Settings → API**, copy:
   - Project URL
   - anon/public key
5. Put those public values in `public/config.js`.
6. Push to `main`; GitHub Pages redeploys automatically.

The anon key is designed for browser use. Row Level Security in `schema.sql` restricts each player to their own bracket and restricts result entry to Bradley's admin email.

## Game rules

- Full 11-game bracket
- Picks lock Friday, December 18, 2026 at 8:00 PM ET
- Scoring: first round 1, quarterfinals 2, semifinals 4, championship 8 (28 max)
- Championship total-points tiebreaker
- Leaderboard recalculates when the admin enters a result

## Later: move to Vercel

The repo also contains Vercel Functions (`api/`) and a private Vercel Blob JSON store (`lib/`). To move later, import the repo into Vercel, connect a private Blob store, and set `ADMIN_EMAILS=brad.cornett@fenixlogic.com`.
