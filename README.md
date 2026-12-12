# ASX Compass

Personal ASX research dashboard. Next.js on Vercel, Supabase for data and login, Claude API for research.

- **Update** (dashboard): sweeps the ASX, collects figures from source pages, scores options with Claude Opus, saves the results. Runs in steps from the browser so each request stays under the Vercel time limit.
- **Get guidance**: uses the latest research plus your amount, settings and holdings. Ranking and the illustrative split are computed in code (`lib/scoring.ts`); Opus writes the explanation.
- **History**: previous top 10s against latest prices.

Environment variables: `ANTHROPIC_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_KEY`, optional `CRON_SECRET`, `JUDGE_MODEL` (default claude-opus-5-5), `GATHER_MODEL` (default claude-haiku-5-5).

General information only, not financial advice.
