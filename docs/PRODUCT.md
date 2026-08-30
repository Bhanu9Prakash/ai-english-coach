# Lucid — Product definition

## 1. The problem

The users we build for are not beginners. They read English, work in English, watch
English, and understand vocabulary far beyond what they use. Their gap is not
comprehension. It is **expression**.

> The distance between the English they *understand* and the English they *produce*
> is the entire product.

Symptoms we design against, directly:

| Symptom | What the product does about it |
|---|---|
| Same 800 words on rotation | Weak-word detection on their own transcripts → precision alternatives → forced production |
| Sophisticated vocabulary stays passive | A 9-state vocabulary graph where mastery requires *spontaneous production across contexts* |
| Repeat grammar mistakes forever | Error memory with persistence tracking; lessons are generated from their own errors, never from a syllabus |
| Short, flat sentences | Sentence expansion ladders built from their own sentence |
| Hesitation, fillers, translating in their head | Timed fluency challenges measuring WPM, pauses, fillers, self-corrections |
| Can't structure a long explanation | Thought-structuring frameworks practised as a distinct skill |
| Wrong register | Four-variant rewrites (natural / professional / precise) with the differences explained |

## 2. Product promise

Not "learn English". **"Think clearly, express precisely, communicate confidently."**

The transformation is `"I know English."` → `"I can express exactly what I mean."`

## 3. Non-goals

- Not a grammar textbook with chapters.
- Not a beginner course. There is no "the cat sat on the mat".
- Not a Duolingo clone. Gamification is a thin motivational layer over real
  measurement; it is never the point.
- Not a chatbot wrapper. Free chat without measurement and retrieval is not practice.

## 4. Core loop

```
Attempt → Analyze → Improve → Explain → Retry → Remember → Reuse
```

The two steps most products skip are **Retry** and **Reuse**, and they are the two
that create learning:

- **Retry** — after any correction the learner must re-produce the idea themselves,
  from memory, without the correction on screen. `Correction shown → hidden → user
  re-says it → matched against the target features.` An exercise is not complete
  until the retry happens.
- **Reuse** — anything corrected, saved, or newly learned is written into the review
  scheduler and *reappears* in later conversations, writing tasks, and speaking
  prompts. Spontaneous reuse is the strongest mastery signal we record, and it is
  what we celebrate.

The failure mode we explicitly design out:

> user produces poor English → AI produces perfect English → user taps Next.

That teaches almost nothing, so the Next button is not available until the learner
has produced something themselves.

## 5. Learner model

The learner is never a single number. 22 skill dimensions, each with an independent
0–100 estimate, an independent CEFR band, an independent confidence value, and an
independent difficulty setting:

**Language mechanics** — Grammar · Sentence Construction · Sentence Variety ·
Register & Tone
**Vocabulary** — Active Vocabulary · Vocabulary Range · Vocabulary Recognition ·
Verbal Precision
**Speaking** — Speaking Fluency · Pronunciation · Confidence
**Message-level** — Clarity · Concision · Coherence · Naturalness ·
Communication Complexity
**Applied** — Writing · Listening Comprehension · Professional Communication ·
Conversational Communication · Argumentation · Storytelling

Each estimate updates by exponential moving average, weighted by evidence strength
(a 90-second spontaneous monologue moves fluency far more than one multiple-choice
item). **Every update is appended, never overwritten** — the history is the product's
most valuable asset, because it is what makes "three months ago vs today" possible.

CEFR is used internally as one reference point and shown as a band per dimension. It
is never shown as a single overall level, because a single level is exactly the
lie this product exists to correct: most of our users are C1 at recognition and B1
at production, and averaging that to "B2" destroys the insight.

### Long-term memory

Beyond skill estimates we persist: recurring grammar errors and their persistence;
eliminated errors (with the date and the streak of clean sentences since); overused
words with counts and contexts; the vocabulary graph; saved phrases; pronunciation
difficulties; filler-word profile; preferred difficulty per skill; goals;
professional context; topics they engage with; skills improving vs plateauing;
every attempt and retry.

## 6. Assessment model

A 10–20 minute diagnostic in five parts, conversational rather than exam-like:

1. **Speaking** (60–90s spontaneous monologue) → fluency, pronunciation, hesitation,
   fillers, vocabulary diversity, sentence complexity, coherence, idea development
2. **Writing** (short response) → grammar, structure, clarity, concision, tone,
   register, precision
3. **Sentence reconstruction** (fix awkward sentences) → error *recognition*,
   naturalness judgement, register sensitivity
4. **Vocabulary in context** (production, collocation, nuance — never dictionary
   definitions) → active vs passive vocabulary, collocation, nuance, register
5. **Situational communication** (disagree, clarify, explain a delay) →
   appropriateness, professional/diplomatic register

The output is the **Communication Profile**: per-dimension bands, plus a written
interpretation that names the single highest-leverage gap. The signature insight the
profile is built to deliver:

> "You understand considerably more English than you actively use. Your biggest
> opportunity is converting passive vocabulary into active vocabulary."

We never ask "what is your English level?" — users cannot self-assess accurately, and
asking sets an anchor we then have to fight.

## 7. Adaptive difficulty

Difficulty adapts **per skill**, independently, and mostly invisibly. Target success
band: **70–85%**.

- Above 85% sustained → raise complexity, strip scaffolding and hints, demand
  spontaneous production, longer answers, unfamiliar contexts, nuanced register.
- Below 70% → simplify, add a worked example, isolate the sub-skill, reduce load,
  guided practice, and re-queue via spaced repetition.

Moving down is never surfaced as failure or loss. There is no visible "you dropped
a level".

## 8. Curriculum engine

Continuously answers one question: **"What is the highest-value thing this learner
should practise next?"** Every candidate activity is scored on:

`urgency` (overdue reviews, error persistence) ·
`impact` (gap size × goal alignment) ·
`readiness` (is the prerequisite in place, is difficulty in band) ·
`variety` (has this modality appeared too often lately) ·
`recency` (avoid immediate repeats)

The top-scoring set is rebalanced across vocabulary, grammar, pronunciation,
speaking, conversation, writing, review, thought structuring, sentence construction
and professional communication, then fitted to the learner's chosen session length
(5 / 15 / 30 / 60 minutes).

## 9. Information architecture

`Today` (adaptive daily stream) · `Coach` (free conversation) · `Practice` (exercise
library) · `Vocabulary` (active vocabulary system) · `Progress` (analytics, reports,
history, calendar, profile) · `Review` (spaced repetition queue) ·
`Profile / Settings`

Mobile bottom nav carries the first five. Review and Settings are reached
contextually and from Profile.

## 10. Core journeys

| | Journey | Route path |
|---|---|---|
| A | First-time user | `/` → `/signup` → `/onboarding` → `/diagnostic` → `/diagnostic/results` → `/profile-summary` → `/today` |
| B | Daily learner | `/today` → `/session/:id` → per-activity feedback → retry → celebration → `/today` (updated) |
| C | Vocabulary | `/vocabulary` → `/review` → recognition → production → pronunciation → mastery step |
| D | Conversation | `/coach` → scenario → live turn-taking → silent error tracking → `/coach/:id/feedback` → retry segment → save vocabulary |
| E | Say It Better | `/say-it-better` → variants → explanation → save → retry → vocabulary graph updated |
| F | Progress | `/progress` → charts → streak → profile → vocabulary growth → weakness → historical comparison → `/progress/history` |
| G | Returning user | `/today` with personalised greeting, streak context, resume-in-place |

## 11. Feedback philosophy

Priority order, always: **meaning → clarity → naturalness → important grammar →
vocabulary → style → minor polish.** At most **three** items are surfaced at once;
the rest are recorded silently into the learner model and will resurface as practice.

Four classes are kept strictly distinct — incorrect · unnatural · less precise ·
stylistically optional — and are never presented with the same weight or colour.

During live conversation we do **not** interrupt. Errors are tracked silently;
intervention happens only when meaning actually broke down. Feedback comes at the
end, prioritised, with a replayable retry segment.

The quality bar forbids: invented grammar rules, style presented as error,
formalising everything, erasing the learner's voice, pushing unusual vocabulary,
rewarding verbosity, and "correcting" accent features that don't affect
intelligibility.

## 12. Success metrics

Primary (learning outcomes): active vocabulary growth · passive→active conversion
rate · vocabulary diversity (MTLD) · repeated-word reduction · grammar accuracy ·
recurring errors eliminated · filler-word rate · spontaneous vocabulary reuse ·
sustained-explanation length at constant clarity · improvement between repeated
speaking samples on the same prompt · pronunciation · writing quality.

Secondary (behaviour): diagnostic completion · daily practice completion · practice
and conversation minutes · **retry rate** · production-to-recognition ratio · review
completion · weekly retention.

Streak length and XP are **not** success metrics. They are motivational metadata.
