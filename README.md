# Lucid

An adaptive English **communication** coach — for people who already know English
and still cannot say exactly what they mean.

> The distance between the English you *understand* and the English you
> *produce* is the entire product.

This is not a language course. There is no "the cat sat on the mat". It is built
for someone who reads English, works in English, watches English, and is quietly
frustrated that they sound less capable than they are.

```
"I know English."  →  "I can express exactly what I mean."
```

---

## What it does

**Listens first.** A 10–20 minute diagnostic across speaking, writing, sentence
repair, vocabulary-in-use and real situations. It never asks what your level is —
people cannot self-assess, and the question sets an anchor the product then has
to fight.

**Builds a profile, not a level.** 22 independent dimensions, each with its own
score, confidence and difficulty. A single overall level would hide the finding
that matters most: most learners are C1 at recognition and B1 at production, and
averaging that to "B2" destroys the insight.

**Makes your own language the syllabus.** Every exercise is generated from your
sentences, your overused words, and the mistakes you actually repeat. Not a
chapter list.

**Demands the retry.** After a correction the app hides it and asks you to
re-produce the idea from memory, then checks whether the corrected features
actually reappeared. Copy the correction back verbatim and it says so. This is
the step most products skip, and it is where the learning is.

**Waits until the end of a conversation.** The coach tracks errors silently while
you talk — interrupting every mistake is the fastest way to destroy fluency —
then gives three high-impact notes and one segment worth doing again.

**Shows you the evidence.** Your first speaking sample sits beside today's, same
prompt, months apart, with the measured deltas between them.

## Screens

`Today` adaptive daily stream · `Coach` scenario conversations ·
`Practice` exercise library · `Vocabulary` the passive-to-active graph ·
`Progress` analytics, history, calendar, weekly report ·
`Review` spaced repetition · `Say It Better` the flagship rewrite surface ·
`Profile` settings, theme, logout

## Running it

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # typecheck + production build
npm run preview
```

There is no backend and no API key. Everything — profile, history, recordings,
skill estimates — lives in this browser.

### Trying it with history

The landing page offers **"Explore with sample data"**, which loads a learner
with three months of internally consistent history: the practice dates produce
the streak, the snapshots match the skill curve, and the two speaking samples
show a real 141% vocabulary-diversity gain and a 42% filler-word drop between
the diagnostic and today.

## How the intelligence works

`docs/ARCHITECTURE.md` has the detail. The short version: ten conceptually
separate engines (diagnostic, tutor, conversation, language analysis, curriculum,
vocabulary, error memory, progress, scenario generation, review scheduler) all
call one `AiProvider` interface.

The default implementation runs **locally and deterministically**, and it is not
a mock that returns canned text. It is a real analyzer: a 70-rule error grammar
aimed at the patterns this audience actually repeats, MTLD lexical diversity,
filler and hedge detection with context guards, clause density, connective
inventory, register classification, and per-skill scoring on saturating curves.
Run it on real learner text and it produces real findings — which is why the
whole loop is demonstrable with no network.

Setting `VITE_AI_ENDPOINT` swaps in a hosted model through the same interface,
with automatic fallback to the local analyzer on any failure.

```
src/
  routes/     screens — no domain logic, no storage access
  components/ ui primitives + domain components + charts
  engines/    all learning intelligence; pure functions, no React
    ai/       the provider boundary (local | remote)
  store/      zustand slices; the only layer that touches persistence
  data/       authored content — lexicon, grammar rules, scenarios, seed learner
  lib/        analysis primitives, speech, storage, dates
  types/      the data model
```

## Design

`DESIGN.md` is the system of record: type scale, spacing, four-plane surfaces, a
designed dark theme (not an inversion), radius tiers, interaction states, the
motion system and its reduced-motion behaviour, chart specification with a
palette validated for colour-vision deficiency in both themes, responsive rules,
and accessibility requirements.

Two rules there are load-bearing and worth stating here:

- **Four kinds of feedback stay visually distinct** — incorrect, unnatural, less
  precise, and stylistically optional. A style preference is never dressed up as
  a rule.
- **Gamification never impersonates evidence.** XP and streaks exist to bring
  people back. They are never presented as proof that anyone's English improved.

## Accessibility

Every route has one `main` landmark and one `h1`. Every chart carries a text
summary and a "view as table" disclosure — nothing is available only on hover.
Voice is an enhancement: every speaking exercise has an equal-standing typed path,
so the product is complete with no microphone, no permission and no browser
support. Motion honours `prefers-reduced-motion`. Touch targets are 44px, with a
single documented exception (calendar heatmap cells) explained in `DESIGN.md`.

## Verification

`scripts/README.md` describes the checks. `scripts/smoke.mjs` drives the whole
first-run journey in a real browser and walks every route on desktop and mobile,
failing on horizontal overflow or console errors.

## Docs

| File | What it covers |
|---|---|
| `DESIGN.md` | The visual and interaction system |
| `docs/PRODUCT.md` | The problem, the core loop, the learner model, feedback philosophy, success metrics |
| `docs/ARCHITECTURE.md` | Layering, the engines, the AI boundary, the data model |
