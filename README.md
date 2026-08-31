<div align="center">

# Lucid

**An adaptive English _communication_ coach — for people who already know English
and still cannot say exactly what they mean.**

React 19 · TypeScript · Vite · Tailwind v4 · Zustand · Motion — no backend, no API key

</div>

![Today — the adaptive daily practice stream](docs/screenshots/today-desktop.png)

---

> The distance between the English you *understand* and the English you
> *produce* is the entire product.

This is not a language course. There is no *"the cat sat on the mat"*. It is built
for someone who reads English, works in English, watches English, and is quietly
frustrated that they sound less capable than they are.

```
"I know English."  →  "I can express exactly what I mean."
```

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

Then click **"Explore with sample data"** on the landing page. That loads a
learner with three months of internally consistent history — the practice dates
produce the streak, the snapshots match the skill curve, and the two speaking
samples show a real 141% vocabulary-diversity gain and a 42% filler-word drop
between the diagnostic and today. Everything is populated, so no screen is empty
while you work on it.

To go through the real first-run journey instead, use **"Take the 15-minute
diagnostic"**. It works entirely by typing if you have no microphone.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with HMR |
| `npm run build` | Typecheck (`tsc -b`) then production build |
| `npm run typecheck` | Types only, no emit |
| `npm run lint` | oxlint |
| `npm run smoke` | Drives the whole first-run journey in a real browser (see [Verification](#verification)) |
| `npm run shots` | Regenerates the screenshots in this README |
| `npm run try:analysis` | Runs the analyzer over sample sentences, prints findings and scores |
| `npm run try:rewrite` | Runs Say It Better over sample sentences, prints all three variants |
| `npm run try:seed` | Builds the demo learner, prints the derived streak, plan and weekly report |

The `try:*` scripts run the engines in Node with no browser. They are the fastest
loop when you are tuning rules or scoring.

## What it does

<table>
<tr>
<td width="50%" valign="top">

**Listens first.** A 10–20 minute diagnostic across speaking, writing, sentence
repair, vocabulary-in-use and real situations. It never asks what your level is —
people cannot self-assess, and the question sets an anchor the product then has
to fight.

</td>
<td width="50%" valign="top">

**Builds a profile, not a level.** 22 independent dimensions, each with its own
score, confidence and difficulty. One overall level would hide the finding that
matters most: most learners are C1 at recognition and B1 at production, and
averaging that to "B2" destroys the insight.

</td>
</tr>
</table>

![The communication profile — 22 dimensions, each with a diagnostic marker](docs/screenshots/communication-profile.png)

### The core loop demands a retry

`Attempt → Analyze → Improve → Explain → Retry → Remember → Reuse`

The two steps most products skip are **Retry** and **Reuse**, and they are the
two that create learning. After a correction the app *hides* it and asks you to
re-produce the idea from memory, then checks whether the corrected features
actually reappeared. Copy the correction back verbatim and it tells you so.

<div align="center">
<img src="docs/screenshots/core-loop-mobile.png" width="380" alt="A correction with three prioritised findings, two smaller notes logged rather than piled on, and the retry with the correction hidden">
</div>

The failure mode designed out: *user produces poor English → AI produces perfect
English → user taps Next.* The Next button is not available until the learner has
produced something themselves.

### Say It Better

Type or speak anything. Get it back three ways with the differences explained,
then say it yourself.

![Say It Better — natural, professional and precise variants with explained changes](docs/screenshots/say-it-better.png)

### Conversations that don't interrupt

Scenarios are picked for where the learner is now — one step above comfortable —
and each says why it was chosen. The generated one is composed from their stated
context, their goals, the words sitting passive in their vocabulary, and the
grammar habit they are currently fighting.

![Coach — a scenario picked for the learner, plus one generated from their own situation](docs/screenshots/coach-dark.png)

The coach then tracks errors **silently** while you talk — interrupting every
mistake is the fastest way to destroy fluency — and gives three high-impact notes
and one segment worth doing again at the end.

<div align="center">
<img src="docs/screenshots/conversation-mobile.png" width="330" alt="A workplace scenario conversation in progress">
<img src="docs/screenshots/conversation-feedback.png" width="330" alt="End-of-conversation feedback: what went well, high-impact improvements, and the numbers">
</div>

### Vocabulary as a state machine, not a word list

```
encountered → recognized → understood → attempted → used_with_help
  → used_unaided → used_across_contexts → spontaneous → mastered
```

Recognition can carry a word to `understood` **and no further**. `spontaneous`
requires producing the word without being prompted for it, detected by scanning
free production. `mastered` needs that plus retention across three spaced reviews.

![Vocabulary — the passive-to-active graph, and the words you lean on](docs/screenshots/vocabulary.png)

### Progress measures learning, not activity

![Progress in dark mode — then-versus-now speaking comparison and longitudinal charts](docs/screenshots/progress-dark.png)

The comparison at the top is the emotional payoff and the reason history is
append-only: same prompt, months apart, with the measured deltas between them.

![Practice history — the calendar, and your first speaking sample beside today's](docs/screenshots/history-dark.png)

### Mobile is a first-class surface

Not a squeezed desktop layout. One focused exercise at a time, the primary action
in a sticky bar within thumb reach and above the tab bar, `100dvh` with
`visualViewport` tracking so the keyboard never hides the composer, safe-area
insets respected, and voice as the largest control on any speaking surface.

<div align="center">
<img src="docs/screenshots/today-mobile.png" width="330" alt="Today on mobile — the same adaptive plan, one column, sticky start button">
</div>

`npm run smoke` fails the build if any route overflows horizontally at 390px.

---

## Architecture

```
src/
  routes/       screens — no domain logic, no direct storage access
  components/
    ui/         primitives: Button, Card, Sheet, Tabs, Field, Toast, …
    domain/     AppShell, VoiceInput, FeedbackPanel, RetryStep, Exercise, Lumi
    charts/     LineChart, BarChart, StatTile, PracticeCalendar, ChartFrame
  engines/      all learning intelligence — pure functions, no React
    ai/         the provider boundary (local | remote)
  store/        zustand slices; the only layer that touches persistence
  data/         authored content — lexicon, grammar rules, scenarios, seed learner
  lib/          analysis primitives, speech, storage, dates
  types/        the data model
```

**The one layering rule:** data flows `routes → store → engines → data`.
Engines never import from `routes` or `store`; routes never import from
`lib/storage`. If you find yourself wanting to break this, the logic probably
belongs in an engine.

### The engines

Ten conceptually separate responsibilities, each a module with its own interface:

| Engine | Responsibility | File |
|---|---|---|
| Language Analysis | Grammar, vocabulary, fluency, clarity, coherence from raw text | `engines/analysis.ts` |
| Diagnostic | Assessment responses → 22 skill estimates + written interpretation | `engines/diagnostic.ts` |
| Tutor | The three variants, retry targets, expansion ladders | `engines/tutor.ts` |
| Conversation | Scenario turn-taking, silent tracking, end-of-session feedback | `engines/conversation.ts` |
| Curriculum | Scores and selects the next activities | `engines/curriculum.ts` |
| Vocabulary | The passive→active state machine | `engines/vocabulary.ts` |
| Error Memory | Recurring-error model, persistence, elimination | `engines/errorMemory.ts` |
| Progress | Longitudinal metrics, trends, evidence-based milestones | `engines/progress.ts` |
| Scenario Generation | Composes scenarios from learner state | `engines/scenario.ts` |
| Review Scheduler | SM-2 with production weighting | `engines/review.ts` |

### The AI boundary

Every engine calls one interface, never an implementation:

```ts
// engines/ai/provider.ts
interface AiProvider {
  analyze(input: AnalysisRequest): Promise<AnalysisResult>
  rewrite(input: RewriteRequest): Promise<Variants>
  converse(input: ConverseRequest): Promise<ConverseResult>
  explain(input: ExplainRequest): Promise<ExplainResult>
}
```

**`LocalProvider` is the default, and it is not a mock.** It runs a real
deterministic analyzer: a 70-rule error grammar aimed at the patterns this
audience actually repeats, MTLD lexical diversity, context-guarded filler and
hedge detection, clause density, connective inventory, register classification,
and per-skill scoring on saturating curves. Run it on real learner text and it
produces real findings — which is why the whole loop is demonstrable offline.

```bash
npm run try:analysis   # see it work
```

**`RemoteProvider` is scaffolded and off by default.** Set `VITE_AI_ENDPOINT` and
it takes over, speaking the same interface and falling back to the local analyzer
on any failure — so enabling a hosted model can only add quality, never take the
product down.

```bash
# .env.local
VITE_AI_ENDPOINT=https://your-endpoint/analyze
```

The endpoint receives `{ task, payload }` and returns the same shapes the local
provider produces. Switching is one line in `engines/ai/index.ts`.

### The analysis pipeline

```
raw text / transcript
  → tokenize                    words, sentences, clauses, contractions preserved
  → surface metrics             wpm, fillers, hedges, repetitions, self-corrections
  → lexical metrics             type-token ratio, MTLD, weak words, rare-word share
  → rule pass                   70+ patterns → findings (class, span, why, fix)
  → cohesion pass               connectives, structure, referential continuity
  → scoring                     per-dimension 0–100 with a confidence weight
  → rank                        meaning > clarity > naturalness > grammar > vocab > style
  → surface top 3               the rest go to the learner model, not the screen
```

## Extending it

### Add a grammar rule

`src/data/grammarRules.ts`. Every rule declares its `class` honestly — `incorrect`
means ungrammatical, `unnatural` means grammatical but not what a speaker would
say, `imprecise` means a sharper word exists, `optional` is taste. Never dress up
taste as a rule.

```ts
{
  id: 'prep-discuss-about',
  label: '"Discuss" takes no preposition',
  pattern: 'discuss about',          // shown in error memory
  category: 'prepositions',
  class: 'incorrect',
  test: /\bdiscuss(ed|ing|es)?\s+about\b/gi,
  fix: (m) => `discuss${m[1] ?? ''}`,
  why: '"Discuss" is already transitive — you discuss something, not about something.',
  skills: ['grammar'],
  priority: 3,                        // higher priority claims a span first
  guard: (m, text) => true,           // optional: suppress in context
}
```

Two things that will bite you:

- **`priority` decides which rule claims an overlapping span**, not declaration
  order. A minor redundancy fix set at priority 2 will lose to a register fix at
  priority 3, which is what you want.
- **Use `guard` for anything ambiguous.** `works` is a real verb; the uncountable
  rule only fires on the noun reading.

Verify with `npm run try:analysis` (add your sentence to the sample list).

### Add a word

`src/data/lexicon.ts`. Words are taught as **chunks**, not definitions —
`collocations` is what makes an entry usable. `upgrades` links the word back to
the weak word it replaces, which is what lets the coach say *"you used 'very
important' 11 times, here is the word you were reaching for."*

```ts
L({
  id: 'v-mitigate', word: 'mitigate', pos: 'verb', cefr: 'C1',
  meaning: 'make something bad less severe',
  register: 'professional',
  collocations: ['mitigate the risk', 'mitigate the impact', 'steps to mitigate'],
  examples: ['We added a feature flag to mitigate the risk of a bad rollout.'],
  synonyms: ['reduce', 'lessen'], antonyms: ['aggravate'],
  family: ['mitigation'],
  upgrades: ['make better', 'fix'],   // ← the weak words this replaces
  nuance: 'You mitigate a risk or an impact, never a task. It means "make less bad", never "solve".',
  pronunciation: 'MIT-i-gayt',
  topics: ['work', 'risk', 'technical'],
})
```

### Add a conversation scenario

`src/data/scenarios.ts`. `beats` give a conversation shape — the coach steers
toward them so practice goes somewhere instead of drifting, and hitting them is
what end-of-session feedback reports on.

```ts
{
  id: 's-delay', category: 'workplace', title: 'Explaining a delay to your manager',
  situation: 'A piece of work will miss its date by three days.',
  role: 'A manager who dislikes surprises more than delays',
  objective: 'Deliver the news early, explain the cause without excuses, propose a path.',
  difficulty: 3,
  skillIds: ['professionalCommunication', 'clarity', 'confidence'],
  openingLine: 'You wanted a minute? Go ahead.',
  beats: ['lead with the news', 'give the cause plainly', 'propose the recovery', 'confirm the new date'],
  targetLanguage: ['I want to flag something early', 'The underlying cause is…'],
}
```

Static scenarios are the floor. `engines/scenario.ts` composes new ones from the
learner's context, goals, error memory and current vocabulary.

### Add an exercise format

1. Add the format to `ExerciseFormat` in `src/types/model.ts`.
2. Add a renderer in `src/components/domain/Exercise.tsx` and a `case` in the
   switch. It receives a `PracticeActivity` and calls `onSubmit(ExerciseResult)`.
3. Emit activities using it from `engines/curriculum.ts`, or add a recipe to the
   library in `routes/Practice.tsx`.

The session player handles everything after `onSubmit` — analysis, feedback, the
retry, scoring, and the store writes.

## Conventions and gotchas

These are the ones that cost time if you don't know them:

- **History is append-only.** `SkillSnapshot`, `ProgressSnapshot`,
  `ExerciseAttempt` and `SpeakingSample` are written once and never mutated.
  "Three months ago vs today" only exists because of this. Do not "clean up" old
  rows.
- **Never splice two metrics into one series.** Grammar *accuracy* (share of
  error-free attempts) and the grammar *skill score* are different quantities on
  different scales. When a window holds no evidence, carry the previous value
  forward — do not substitute the other metric.
- **`min-w-0` on grid and flex children**, or `truncate` silently does nothing and
  the layout overflows sideways on mobile.
- **A raised element uses `--surface-3`, not `--surface`.** `--surface` is lighter
  than `--surface-2` in light mode and *darker* in dark mode, so a selected
  segment painted with it reads correctly on one theme and inverted on the other.
- **Evidence weight, not raw values.** `applyScores` weights every update by how
  much evidence the sample carries; a one-line answer must not swing a skill.
- **Voice is an enhancement.** Every speaking exercise has an equal-standing typed
  path. If you add a voice surface, add the typed path in the same commit.

## Verification

```bash
npm run build
npx vite preview --port 4173 &
npm run smoke
```

`scripts/smoke.mjs` drives the complete first-run journey in a real browser —
landing → signup → onboarding → all five diagnostic stages → profile → Today —
then walks the demo learner through every route on desktop and mobile. It fails
on horizontal overflow or console errors, and prints the generated practice plan
so you can see the curriculum reacting to the seeded learner.

`scripts/screenshots.mjs` regenerates everything in this README against a
production preview, so the docs always show what actually ships.

## Accessibility

Every route has one `main` landmark and one `h1`. Every chart carries a text
summary and a "view as table" disclosure — nothing is available only on hover.
Motion honours `prefers-reduced-motion`. Touch targets are 44px, achieved with
expanded hit areas rather than bigger visuals, with a single documented exception
(calendar heatmap cells) explained in `DESIGN.md`.

Voice is optional throughout: the product is complete with no microphone, no
permission, and no browser support for the Web Speech API. `lib/speech.ts`
feature-detects `SpeechRecognition` and `MediaRecorder` independently and
degrades in stages.

## Data and privacy

There is no backend. Profile, history, recordings and skill estimates live in
`localStorage` (JSON) and IndexedDB (audio blobs), keyed per account. Nothing is
uploaded anywhere. `store/persist.ts` holds a `SCHEMA_VERSION` and a migration
chain so a released build can evolve the model without wiping a learner's history.

Swapping in a server means replacing one persistence adapter and one AI provider.
Nothing else moves.

## Docs

| File | What it covers |
|---|---|
| [`DESIGN.md`](DESIGN.md) | Type scale, spacing, surfaces, dark theme, motion, chart specification with a CVD-validated palette, responsive rules, accessibility |
| [`docs/PRODUCT.md`](docs/PRODUCT.md) | The problem, the core loop, the 22-dimension learner model, feedback philosophy, success metrics |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Layering, the engines, the AI boundary, the data model, error handling |
| [`scripts/README.md`](scripts/README.md) | What each script is for |

Two rules from `DESIGN.md` are load-bearing enough to repeat here:

- **Four kinds of feedback stay visually distinct** — incorrect, unnatural, less
  precise, stylistically optional. A style preference is never presented as a rule.
- **Gamification never impersonates evidence.** XP and streaks exist to bring
  people back. They are never presented as proof that anyone's English improved.
