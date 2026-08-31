# scripts

| Script | What it does |
|---|---|
| `smoke.mjs` | Drives the first-run journey end to end in a real browser (landing → signup → onboarding → all five diagnostic stages → profile → Today), then walks the demo learner through every main route on desktop, checking for horizontal overflow and console errors at each step. Requires `npm run build && npx vite preview --port 4173` first. |
| `try-analysis.ts` | Runs the language analysis engine over sample learner sentences and prints the findings, metrics and per-skill scores. Useful when tuning the rule pack or the scoring curves. |
| `try-seed.ts` | Builds the seeded demo learner and prints the derived streak, vocabulary stats, weekly report and today's plan — a fast check that the engines still agree with each other. |

Run the TypeScript ones with the app tsconfig so the `@/` alias resolves:

```
npx tsx --tsconfig tsconfig.app.json scripts/try-analysis.ts
SHOT_DIR=/tmp/shots node scripts/smoke.mjs
```
