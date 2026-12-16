# Playoff Bracket Challenge

A no-database College Football Playoff bracket challenge built for GitHub + Vercel.

## How it works

- Static site in `public/`
- Vercel Functions in `api/`
- Accounts, sessions, brackets, and results stored as small private JSON files in Vercel Blob
- No Postgres/MySQL/Firebase database to provision or pay for
- Email/password login with hashed passwords and HttpOnly session cookies
- Full 11-game bracket
- Picks lock Friday, December 18, 2026 at 8:00 PM ET
- Scoring: first round 1, quarterfinals 2, semifinals 4, championship 8 (28 max)
- Championship total-points tiebreaker
- Leaderboard recalculates immediately when the admin enters a result

This design is intentionally sized for a friends/family/group challenge. If it grows to thousands of simultaneous players, move the JSON store to a real database.

## Vercel setup

1. Import this GitHub repository into Vercel.
2. Create a **private** Vercel Blob store and connect it to the project. Vercel adds the Blob environment variables automatically.
3. Add environment variables:
   - `ADMIN_EMAILS=brad.cornett@fenixlogic.com`
   - Optional: `INVITE_CODE=your-code` to make registration invite-only
4. Deploy.
5. Register with the admin email to unlock result entry.

## Local development

```sh
npm install
npm test
npx vercel dev
```

Without Blob environment variables, local development stores JSON under `.data/` (gitignored).
