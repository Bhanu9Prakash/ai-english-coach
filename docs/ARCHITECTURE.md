# Lucid — Architecture

## Stack

React 19 · TypeScript · Vite · Tailwind CSS v4 (CSS-first `@theme`) · React Router 7
· Zustand (persisted) · Motion · Lucide.

No backend. All state is local and durable: the learner model, history, and every
attempt live in `localStorage` (JSON) and IndexedDB (audio blobs). This is a real,
complete client — swapping in a server means replacing one persistence adapter and
one AI provider, nothing else.

## Layering

```
routes/          screens; no domain logic, no direct storage access
components/      ui/ primitives  +  domain components
engines/         all learning intelligence — pure functions, no React
  ai/            provider abstraction (local | remote)
store/           zustand slices; the only thing that talks to persistence
data/            authored content: lexicon, grammar rules, scenarios, seed learner
lib/             analysis primitives, speech, storage, date, formatting
types/           the data model
```

Rule: **engines never import from routes or store; routes never import from
`lib/storage`.** Data flows `routes → store → engines → data`.

## AI system

The brief asks for conceptually separate AI responsibilities. Each is a module with
its own interface, even though several currently share one implementation:

| Engine | Responsibility | File |
|---|---|---|
| Language Analysis | Grammar, vocabulary, fluency, clarity, coherence, naturalness from raw text/transcript | `engines/analysis.ts` |
| Diagnostic | Turns assessment responses into 22 skill estimates | `engines/diagnostic.ts` |
| Tutor | Explains a finding, generates the retry target and the expansion ladder | `engines/tutor.ts` |
| Conversation | Runs scenario turn-taking, tracks errors silently | `engines/conversation.ts` |
| Curriculum | Scores and selects the next activities | `engines/curriculum.ts` |
| Vocabulary | Passive/active state machine, exposure and attempt bookkeeping | `engines/vocabulary.ts` |
| Error Memory | Recurring-error model, persistence and elimination | `engines/errorMemory.ts` |
| Progress | Longitudinal metrics, trends, milestones, weekly report | `engines/progress.ts` |
| Scenario Generation | Composes personalised scenarios from learner state | `engines/scenario.ts` |
| Review Scheduler | SM-2-derived spaced repetition with production weighting | `engines/review.ts` |

### The provider boundary

`engines/ai/provider.ts` defines the contract every engine calls:

```ts
interface AiProvider {
  analyze(input: AnalysisRequest): Promise<AnalysisResult>
  rewrite(input: RewriteRequest): Promise<RewriteResult>
  converse(input: ConverseRequest): Promise<ConverseResult>
  explain(input: ExplainRequest): Promise<ExplainResult>
}
```

Two implementations:

- **`LocalProvider` (active, default).** Not a mock of the "return canned text"
  kind. It is a genuine deterministic analyzer: a 60+ rule error grammar targeting
  the specific L2 patterns this product cares about, a weak-word/precision lexicon,
  filler and hedge detection, disfluency and self-correction detection, MTLD and
  type-token vocabulary diversity, sentence-length variance, clause-density and
  subordination scoring, connective/coherence scoring, register classification, and
  a collocation table. Run it on real learner text and it produces real findings —
  which is what makes the whole product loop demonstrable offline.
- **`RemoteProvider` (scaffolded).** Same interface, backed by an LLM. Enabled by
  supplying `VITE_AI_ENDPOINT`; falls back to `LocalProvider` on any error, so the
  product degrades rather than breaks.

Because every engine depends on the interface and not the implementation, upgrading
to a hosted model changes one line in `engines/ai/index.ts`.

## Analysis pipeline

```
raw text / transcript
  → tokenize (words, sentences, clauses, contractions preserved)
  → surface metrics   : wpm, fillers, hedges, repetitions, self-corrections,
                        sentence length mean & variance, clause density
  → lexical metrics   : type-token ratio, MTLD, weak-word hits, rare-word share,
                        academic/professional register share
  → rule pass         : 60+ error patterns → findings (class, span, why, fix)
  → cohesion pass     : connective inventory, referential continuity, structure match
  → scoring           : per-dimension 0–100 with a confidence weight
  → findings ranked   : meaning > clarity > naturalness > grammar > vocab > style
  → top 3 surfaced, remainder written to the learner model
```

## Data model

Persisted entities (`types/model.ts`), matching the brief's §49:

`User` · `UserPreferences` · `LearnerProfile` · `SkillScore` (+ `SkillSnapshot`
history) · `Assessment` · `AssessmentResponse` · `PracticeSession` ·
`PracticeActivity` · `ExerciseAttempt` · `RetryAttempt` · `ConversationSession` ·
`ConversationTurn` · `FeedbackItem` · `GrammarError` · `GrammarErrorOccurrence` ·
`VocabularyItem` · `VocabularyExposure` · `VocabularyAttempt` · `VocabularyMastery` ·
`SavedPhrase` · `PronunciationIssue` · `ReviewItem` · `ReviewSchedule` · `DailyGoal`
· `XPTransaction` · `Streak` · `Achievement` · `Badge` · `WeeklyReport` ·
`ProgressSnapshot` · `SpeakingSample`

**Append-only history.** `SkillSnapshot`, `ProgressSnapshot`, `ExerciseAttempt` and
`SpeakingSample` are never mutated or deleted. Longitudinal comparison — the
product's emotional payoff — depends on it.

## Vocabulary state machine

```
encountered → recognized → understood → attempted → used_with_help
  → used_unaided → used_across_contexts → spontaneous → mastered
```

Advancement rules:
- Recognition items can carry a word to `understood` and no further.
- `used_unaided` requires production with no hint, in a context not previously seen.
- `spontaneous` requires the learner to produce the word **without being prompted
  for it** — detected by scanning free production (conversation, Say It Better,
  writing) for words in the learner's own review queue.
- `mastered` requires `spontaneous` plus retention across ≥ 3 spaced reviews.

Regression is possible: a failed review drops the state one step and shortens the
interval.

## Review scheduler

SM-2 with modifications: production items carry a 1.3× interval weight (harder to
earn, longer to keep); a failed item returns within a day; grammar-error items are
scheduled by *persistence*, not just lapse count; items the learner used
spontaneously in the wild get an immediate interval bonus and a celebration event.

## Speech

`lib/speech.ts` wraps the Web Speech API (`SpeechRecognition`) for transcription and
`MediaRecorder` for audio capture. Both are feature-detected. Every speaking exercise
has an equal-standing typed path, so the product is fully usable with no microphone,
no permission, and no browser support. Audio blobs go to IndexedDB
(`lib/audioStore.ts`) so speaking samples can be replayed for the
"first sample vs today" comparison; transcripts persist regardless.

## Persistence & migration

One versioned root document keyed by user. `store/persist.ts` holds a
`SCHEMA_VERSION` and a migration chain, so a released build can evolve the model
without wiping a learner's history. Writes are debounced (400ms) and wrapped in
try/catch — a quota failure surfaces as a recoverable banner, never data loss in
the current session.

## Error handling

Every AI call goes through `withRecovery()`: timeout, one retry, then a typed
failure the UI renders as a retryable state with the learner's input preserved.
In-progress exercise input is mirrored to session storage on every change, so a
refresh mid-exercise restores the draft.
