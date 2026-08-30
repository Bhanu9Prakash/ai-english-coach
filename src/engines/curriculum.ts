/**
 * Curriculum Engine.
 *
 * Answers one question continuously: what is the highest-value thing this
 * learner should practise next?
 *
 * Every candidate activity is scored on urgency, impact, readiness, variety and
 * recency, then the winning set is rebalanced across modalities and fitted to
 * the session length the learner picked. Nobody gets a generic lesson sequence.
 */
import { FRAMEWORKS } from '@/data/frameworks'
import { LEXICON_BY_ID } from '@/data/lexicon'
import { SKILL_BY_ID } from '@/data/skills'
import { prioritiseErrors, errorSummary } from '@/engines/errorMemory'
import { dueItems } from '@/engines/review'
import { suggestNewWords, stateIndex, isPassive } from '@/engines/vocabulary'
import { pickScenario } from '@/engines/scenario'
import { uid } from '@/lib/id'
import type {
  ActivityKind,
  GoalId,
  LucidState,
  PracticeActivity,
  SessionLength,
  SkillId,
} from '@/types/model'

interface Candidate {
  activity: Omit<PracticeActivity, 'id' | 'status'>
  urgency: number
  impact: number
  readiness: number
  variety: number
  recency: number
}

const GOAL_SKILLS: Record<GoalId, SkillId[]> = {
  'speak-confidently': ['speakingFluency', 'confidence', 'conversationalCommunication'],
  professional: ['professionalCommunication', 'registerAndTone', 'clarity'],
  grammar: ['grammar', 'sentenceConstruction'],
  vocabulary: ['activeVocabulary', 'vocabularyRange', 'verbalPrecision'],
  pronunciation: ['pronunciation', 'speakingFluency'],
  interviews: ['storytelling', 'professionalCommunication', 'confidence'],
  writing: ['writing', 'concision', 'coherence'],
  natural: ['naturalness', 'registerAndTone'],
  'explain-ideas': ['clarity', 'coherence', 'communicationComplexity'],
  presentations: ['coherence', 'confidence', 'argumentation'],
  everyday: ['conversationalCommunication', 'naturalness'],
  everything: [],
}

function goalWeight(state: LucidState, skills: SkillId[]): number {
  const goalSkills = new Set(state.profile.goals.flatMap((g) => GOAL_SKILLS[g] ?? []))
  if (!goalSkills.size) return 1
  return skills.some((s) => goalSkills.has(s)) ? 1.6 : 0.85
}

/**
 * Impact = how much this activity is worth to *this* learner right now:
 * the size of the gap it addresses, weighted by whether it serves a stated goal.
 */
function impactOf(state: LucidState, skills: SkillId[], base: number): number {
  return base * goalWeight(state, skills) * (0.7 + gapSize(state, skills) * 1.8)
}

/** How far below the learner's own average a skill sits — the size of the gap. */
function gapSize(state: LucidState, skills: SkillId[]): number {
  const values = Object.values(state.skills).map((s) => s.value)
  const mean = values.reduce((a, b) => a + b, 0) / Math.max(values.length, 1)
  const own = skills.map((s) => state.skills[s]?.value ?? mean)
  const min = Math.min(...own)
  return Math.max(0, mean - min) / 100
}

function recentKinds(state: LucidState, n = 12): ActivityKind[] {
  const acts: ActivityKind[] = []
  for (let i = state.sessions.length - 1; i >= 0 && acts.length < n; i--) {
    for (const a of state.sessions[i].activities) {
      if (a.status === 'complete') acts.push(a.kind)
    }
  }
  return acts
}

export function buildDailyPlan(state: LucidState, minutes: SessionLength): PracticeActivity[] {
  const candidates: Candidate[] = []
  const recent = recentKinds(state)
  const varietyPenalty = (kind: ActivityKind) => {
    const count = recent.slice(0, 6).filter((k) => k === kind).length
    return Math.max(0.35, 1 - count * 0.28)
  }

  /* ------------------------------------------------- 1. overdue reviews --- */
  const due = dueItems(state.reviewItems)
  if (due.length) {
    const batch = due.slice(0, Math.min(6, due.length))
    candidates.push({
      activity: {
        kind: 'review',
        format: 'recall',
        title: `Bring back ${batch.length} ${batch.length === 1 ? 'item' : 'items'}`,
        rationale:
          due.length > 6
            ? `${due.length} items are due. These are the ones closest to being forgotten.`
            : 'These are due today — a short review keeps them from slipping.',
        estimatedMinutes: Math.max(2, Math.round(batch.length * 0.7)),
        skillIds: ['activeVocabulary', 'grammar'],
        difficulty: 3,
        payload: { prompt: 'Recall and use each item.', reviewItemIds: batch.map((b) => b.id) },
      },
      urgency: Math.min(1, due.length / 8) * 1.15,
      impact: impactOf(state, ['activeVocabulary', 'grammar'], 0.75),
      readiness: 1,
      variety: varietyPenalty('review'),
      recency: 1,
    })
  }

  /* ------------------------------------------------ 2. recurring errors --- */
  const errors = prioritiseErrors(state.errors)
  for (const err of errors.slice(0, 2)) {
    const occ = err.occurrences[err.occurrences.length - 1]
    candidates.push({
      activity: {
        kind: 'grammar-fix',
        format: 'rewrite',
        title: `Fix a recurring mistake: ${err.label.toLowerCase()}`,
        rationale: `You have made this ${errorSummary(err).toLowerCase()} It is a habit, not a knowledge gap.`,
        estimatedMinutes: 2,
        skillIds: ['grammar'],
        difficulty: state.skills.grammar?.difficulty ?? 3,
        payload: {
          prompt: 'Rewrite this the way it should sound.',
          source: occ?.sentence ?? '',
          target: occ?.correction ?? '',
          errorId: err.id,
          hint: err.explanation,
        },
      },
      urgency: Math.min(1, err.occurrences.length / 6),
      impact: impactOf(state, ['grammar'], 0.9),
      readiness: 1,
      variety: varietyPenalty('grammar-fix'),
      recency: 1,
    })
  }

  /* ------------------------------------------- 3. activate passive words -- */
  const passive = Object.values(state.vocabulary)
    .filter(isPassive)
    .sort((a, b) => stateIndex(b.state) - stateIndex(a.state))
    .slice(0, 3)
  if (passive.length >= 2) {
    const words = passive.map((p) => LEXICON_BY_ID[p.wordId]).filter(Boolean)
    candidates.push({
      activity: {
        kind: 'vocabulary-activation',
        format: 'write',
        title: `Activate ${words.length} words you already understand`,
        rationale: `You recognise ${words.map((w) => `"${w.word}"`).join(', ')} but have not produced ${words.length > 1 ? 'them' : 'it'} yet.`,
        estimatedMinutes: 3,
        skillIds: ['activeVocabulary', 'verbalPrecision'],
        difficulty: state.skills.activeVocabulary?.difficulty ?? 3,
        payload: {
          prompt: 'Write one sentence about your own work using each word naturally.',
          requiredWords: words.map((w) => w.word),
          vocabularyIds: words.map((w) => w.id),
        },
      },
      urgency: 0.6,
      impact: impactOf(state, ['activeVocabulary'], 1),
      readiness: 1,
      variety: varietyPenalty('vocabulary-activation'),
      recency: 1,
    })
  }

  /* ------------------------------------------------- 4. new vocabulary ---- */
  const overused = Object.entries(state.overusedWords)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 4)
    .map(([w]) => w)
  const fresh = suggestNewWords(state.vocabulary, topicsFor(state), overused, 3)
  if (fresh.length) {
    const target = overused[0]
    candidates.push({
      activity: {
        kind: 'collocation',
        format: 'contextual-choice',
        title: `Three precision upgrades`,
        rationale: target
          ? `You reached for "${target}" ${state.overusedWords[target].count} times recently. These are sharper.`
          : 'Words that will widen what you can express precisely.',
        estimatedMinutes: 3,
        skillIds: ['verbalPrecision', 'vocabularyRange'],
        difficulty: state.skills.verbalPrecision?.difficulty ?? 3,
        payload: {
          prompt: 'Choose the word that fits the context.',
          vocabularyIds: fresh.map((f) => f.id),
        },
      },
      urgency: 0.4,
      impact: impactOf(state, ['verbalPrecision', 'vocabularyRange'], 0.85),
      readiness: 1,
      variety: varietyPenalty('collocation'),
      recency: 1,
    })
  }

  /* --------------------------------------------------- 5. speaking -------- */
  const fluency = state.skills.speakingFluency?.value ?? 55
  const speakingSeconds = fluency > 70 ? 120 : fluency > 50 ? 90 : 60
  candidates.push({
    activity: {
      kind: 'speaking-challenge',
      format: 'speak',
      title: `Speak for ${speakingSeconds} seconds`,
      rationale: state.snapshots.length
        ? 'Timed speaking is the fastest way to shorten the gap between thinking and saying.'
        : 'Spontaneous speaking under mild time pressure builds retrieval speed.',
      estimatedMinutes: Math.ceil(speakingSeconds / 60) + 1,
      skillIds: ['speakingFluency', 'confidence', 'coherence'],
      difficulty: state.skills.speakingFluency?.difficulty ?? 3,
      payload: {
        prompt: speakingPrompt(state),
        seconds: speakingSeconds,
        requiredWords: fresh.slice(0, 1).map((f) => f.word),
      },
    },
    urgency: 0.55,
    impact: impactOf(state, ['speakingFluency', 'confidence'], 0.95),
    readiness: 1,
    variety: varietyPenalty('speaking-challenge'),
    recency: 1,
  })

  /* --------------------------------------------------- 6. scenario -------- */
  const scenario = pickScenario(state)
  if (scenario) {
    candidates.push({
      activity: {
        kind: 'scenario',
        format: 'respond',
        title: scenario.title,
        rationale: scenario.rationale ?? `Chosen for your goal of ${goalLabel(state)}.`,
        estimatedMinutes: 4,
        skillIds: scenario.skillIds,
        difficulty: scenario.difficulty,
        payload: { prompt: scenario.situation, scenarioId: scenario.id },
      },
      urgency: 0.45,
      impact: impactOf(state, scenario.skillIds, 0.9),
      readiness: scenario.difficulty <= (state.skills.professionalCommunication?.difficulty ?? 3) + 1 ? 1 : 0.6,
      variety: varietyPenalty('scenario'),
      recency: 1,
    })
  }

  /* ------------------------------------------- 7. sentence expansion ------ */
  const variety = state.skills.sentenceVariety?.value ?? 55
  if (variety < 68) {
    candidates.push({
      activity: {
        kind: 'sentence-expansion',
        format: 'expand',
        title: 'Build one idea into a fuller sentence',
        rationale: `Your sentences average ${Math.round(lastMeanSentence(state))} words and follow a similar shape. This adds range without adding fog.`,
        estimatedMinutes: 3,
        skillIds: ['sentenceVariety', 'sentenceConstruction', 'communicationComplexity'],
        difficulty: state.skills.sentenceVariety?.difficulty ?? 3,
        payload: {
          prompt: 'Rebuild this idea at each level, keeping it clear.',
          source: expansionSeed(state),
          ladder: ['Add a reason', 'Add a comparison', 'Add the consequence and a qualifier'],
        },
      },
      urgency: 0.4,
      impact: impactOf(state, ['sentenceVariety'], 0.8),
      readiness: 1,
      variety: varietyPenalty('sentence-expansion'),
      recency: 1,
    })
  }

  /* ------------------------------------------ 8. thought structuring ------ */
  const coherence = state.skills.coherence?.value ?? 55
  if (coherence < 72 || state.profile.goals.includes('explain-ideas') || state.profile.goals.includes('presentations')) {
    const framework = FRAMEWORKS[state.sessions.length % FRAMEWORKS.length]
    candidates.push({
      activity: {
        kind: 'thought-structure',
        format: 'structure',
        title: `Structure an answer: ${framework.name}`,
        rationale: 'Most "I could not explain it" moments are structure problems, not language problems.',
        estimatedMinutes: 4,
        skillIds: ['coherence', 'clarity', 'argumentation'],
        difficulty: state.skills.coherence?.difficulty ?? 3,
        payload: {
          prompt: framework.example.prompt,
          framework: framework.id,
        },
      },
      urgency: 0.35,
      impact: impactOf(state, ['coherence', 'clarity'], 0.85),
      readiness: 1,
      variety: varietyPenalty('thought-structure'),
      recency: 1,
    })
  }

  /* ----------------------------------------------------- 9. writing ------- */
  if (state.profile.goals.includes('writing') || state.profile.goals.includes('professional') || (state.skills.writing?.value ?? 60) < 60) {
    candidates.push({
      activity: {
        kind: 'writing',
        format: 'write',
        title: 'Rewrite a message so it lands better',
        rationale: 'Short professional writing is where register mistakes cost the most.',
        estimatedMinutes: 4,
        skillIds: ['writing', 'professionalCommunication', 'concision'],
        difficulty: state.skills.writing?.difficulty ?? 3,
        payload: {
          prompt: 'Rewrite this message so it is clear, warm and professional.',
          source: 'Hi, As discussed kindly do the needful regarding the deployment issue and revert back at the earliest. There is some delay from our side due to some other works. Thanks and regards.',
        },
      },
      urgency: 0.3,
      impact: impactOf(state, ['writing'], 0.8),
      readiness: 1,
      variety: varietyPenalty('writing'),
      recency: 1,
    })
  }

  /* ------------------------------------------------ 10. pronunciation ----- */
  const pron = state.pronunciation.filter((p) => p.status !== 'resolved')
  if (pron.length && (state.profile.goals.includes('pronunciation') || pron[0].occurrences > 3)) {
    candidates.push({
      activity: {
        kind: 'pronunciation',
        format: 'shadow',
        title: `Practise the ${pron[0].label} sound`,
        rationale: `This has come up ${pron[0].occurrences} times. The goal is being understood easily, not changing your accent.`,
        estimatedMinutes: 3,
        skillIds: ['pronunciation'],
        difficulty: 3,
        payload: { prompt: 'Listen, then say it back.', requiredWords: pron[0].examples },
      },
      urgency: 0.5,
      impact: impactOf(state, ['pronunciation'], 0.7),
      readiness: 1,
      variety: varietyPenalty('pronunciation'),
      recency: 1,
    })
  }

  /* ------------------------------------------------------- selection ------ */
  const scored = candidates
    .map((c) => ({
      c,
      score:
        c.urgency * 1.25 + c.impact * 1.4 + c.readiness * 0.6 + c.variety * 0.8 + c.recency * 0.3,
    }))
    .sort((a, b) => b.score - a.score)

  const plan: PracticeActivity[] = []
  const usedKinds = new Set<ActivityKind>()
  let budget = minutes

  // First pass: one of each kind, best first. Variety is a design requirement,
  // not an accident — four vocabulary drills in a row is not a session.
  for (const { c } of scored) {
    if (budget <= 0) break
    if (usedKinds.has(c.activity.kind)) continue
    if (c.activity.estimatedMinutes > budget + 1) continue
    plan.push({ ...c.activity, id: uid('act'), status: 'pending' })
    usedKinds.add(c.activity.kind)
    budget -= c.activity.estimatedMinutes
  }
  // Second pass: fill remaining time, repeats allowed.
  for (const { c } of scored) {
    if (budget < 2) break
    if (plan.length >= 12) break
    if (c.activity.estimatedMinutes > budget + 1) continue
    if (plan.some((p) => p.title === c.activity.title)) continue
    plan.push({ ...c.activity, id: uid('act'), status: 'pending' })
    budget -= c.activity.estimatedMinutes
  }

  return plan
}

function topicsFor(state: LucidState): string[] {
  const t = new Set<string>(state.profile.interests)
  if (state.profile.goals.includes('professional') || state.profile.goals.includes('interviews')) t.add('work')
  if (state.profile.goals.includes('everyday')) t.add('everyday')
  if (state.profile.goals.includes('explain-ideas')) t.add('technical')
  return [...t]
}

function goalLabel(state: LucidState): string {
  const g = state.profile.goals[0]
  return {
    'speak-confidently': 'speaking confidently', professional: 'professional communication',
    grammar: 'stronger grammar', vocabulary: 'a wider active vocabulary',
    pronunciation: 'clearer pronunciation', interviews: 'interviews',
    writing: 'stronger writing', natural: 'sounding natural',
    'explain-ideas': 'explaining ideas', presentations: 'presentations',
    everyday: 'everyday conversation', everything: 'all-round improvement',
  }[g ?? 'everything']
}

function speakingPrompt(state: LucidState): string {
  const prompts = [
    'Explain a decision you made recently and why you made it that way.',
    'Describe a problem you solved this month, and what made it harder than expected.',
    'Explain something from your work to someone with no background in it.',
    'Tell me about a time you disagreed with someone and how it went.',
    'Describe something you changed your mind about.',
    'Explain what you are working on right now, and what the hard part is.',
  ]
  return prompts[state.sessions.length % prompts.length]
}

function expansionSeed(state: LucidState): string {
  const own = state.sessions
    .flatMap((s) => s.attempts)
    .filter((a) => a.response.split(/\s+/).length >= 4 && a.response.split(/\s+/).length <= 12)
    .slice(-1)[0]?.response
  return own ?? 'The meeting was bad.'
}

function lastMeanSentence(state: LucidState): number {
  return state.snapshots[state.snapshots.length - 1]?.meanSentenceLength ?? 12
}

export function planMinutes(plan: PracticeActivity[]): number {
  return plan.reduce((n, a) => n + a.estimatedMinutes, 0)
}

export function skillLabels(ids: SkillId[]): string {
  return ids.map((id) => SKILL_BY_ID[id]?.label ?? id).join(' · ')
}
