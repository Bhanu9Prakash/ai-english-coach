/**
 * Progress Engine.
 *
 * Measures actual learning rather than activity. Everything here is derived
 * from append-only history, which is what makes "three months ago vs today"
 * possible — and what makes the celebrations true rather than decorative.
 */
import { toISODate, daysBetween, startOfWeek, today } from '@/lib/date'
import { round } from '@/lib/text'
import { computeTextMetrics } from '@/engines/analysis'
import { vocabStats } from '@/engines/vocabulary'
import { LEXICON_BY_ID } from '@/data/lexicon'
import { SKILL_BY_ID } from '@/data/skills'
import { uid } from '@/lib/id'
import type {
  ISODate,
  LucidState,
  Milestone,
  ProgressSnapshot,
  SkillId,
  Streak,
  WeeklyReport,
} from '@/types/model'

/* ---------------------------------------------------------------- streak -- */

export function recomputeStreak(practiceDates: ISODate[]): Streak {
  const unique = [...new Set(practiceDates)].sort()
  if (!unique.length) return { current: 0, longest: 0, lastPracticeDate: null, totalDays: 0 }

  let longest = 1
  let run = 1
  for (let i = 1; i < unique.length; i++) {
    if (daysBetween(unique[i - 1], unique[i]) === 1) run++
    else run = 1
    longest = Math.max(longest, run)
  }

  // The current streak survives "today not practised yet" — punishing someone at
  // 09:00 for not having practised today is exactly the manipulative mechanic
  // this product refuses.
  const last = unique[unique.length - 1]
  const gap = daysBetween(last, today())
  let current = 0
  if (gap <= 1) {
    current = 1
    for (let i = unique.length - 1; i > 0; i--) {
      if (daysBetween(unique[i - 1], unique[i]) === 1) current++
      else break
    }
  }
  return { current, longest: Math.max(longest, current), lastPracticeDate: last, totalDays: unique.length }
}

/* -------------------------------------------------------------- snapshot -- */

export function buildSnapshot(state: LucidState, date = today()): ProgressSnapshot {
  const v = vocabStats(state.vocabulary)
  const recent = recentAttemptText(state, 14)
  const grammarAccuracy = accuracyOver(state, 14)
  const previous = state.snapshots[state.snapshots.length - 1]
  return {
    id: uid('snap'),
    date,
    activeVocabulary: v.active,
    passiveVocabulary: v.passive,
    vocabularyDiversity: recent.mtld,
    grammarAccuracy,
    fillerRate: recent.fillerRate,
    speakingMinutes: minutesOfKind(state, 'speaking', 7) || (previous?.speakingMinutes ?? 0),
    practiceMinutes: minutesOfKind(state, 'all', 7) || (previous?.practiceMinutes ?? 0),
    meanSentenceLength: recent.meanSentenceLength,
    clarityScore: state.skills.clarity?.value ?? 55,
    recurringErrors: state.errors.filter((e) => e.status === 'active').length,
    xp: state.xp.reduce((n, t) => n + t.amount, 0),
  }
}

function recentAttemptText(state: LucidState, days: number) {
  const cutoff = Date.now() - days * 86400000
  const texts: string[] = []
  for (const s of state.sessions) {
    for (const a of s.attempts) {
      if (new Date(a.at).getTime() >= cutoff && a.response.length > 10) texts.push(a.response)
    }
  }
  for (const c of state.conversations) {
    for (const t of c.turns) {
      if (t.role === 'learner' && new Date(t.at).getTime() >= cutoff) texts.push(t.text)
    }
  }
  const joined = texts.join('. ')
  if (!joined) {
    const last = state.snapshots[state.snapshots.length - 1]
    return {
      mtld: last?.vocabularyDiversity ?? 42,
      fillerRate: last?.fillerRate ?? 0.04,
      meanSentenceLength: last?.meanSentenceLength ?? 12,
    }
  }
  const m = computeTextMetrics(joined)
  return { mtld: m.mtld, fillerRate: m.fillerRate, meanSentenceLength: m.meanSentenceLength }
}

/**
 * Accuracy is the share of attempts with no error in the window. When there is
 * no new evidence we carry the previous value forward rather than substituting
 * the grammar *skill* score — they are different quantities on different scales,
 * and splicing them puts a cliff in the chart that reports a change that never
 * happened.
 */
export function accuracyOver(state: LucidState, days: number): number {
  const cutoff = Date.now() - days * 86400000
  let correct = 0
  let total = 0
  for (const s of state.sessions) {
    for (const a of s.attempts) {
      if (new Date(a.at).getTime() < cutoff) continue
      total++
      if (a.correct) correct++
    }
  }
  if (!total) {
    return state.snapshots[state.snapshots.length - 1]?.grammarAccuracy ?? state.skills.grammar?.value ?? 60
  }
  const measured = round((correct / total) * 100)
  // Smooth against the last value so a handful of attempts cannot swing the
  // series; the more evidence, the more the new measurement counts.
  const prior = state.snapshots[state.snapshots.length - 1]?.grammarAccuracy
  if (prior == null) return measured
  const weight = Math.min(0.6, total / 25)
  return round(prior * (1 - weight) + measured * weight)
}

export function minutesOfKind(state: LucidState, kind: 'speaking' | 'all', days: number): number {
  const cutoff = Date.now() - days * 86400000
  let mins = 0
  for (const s of state.sessions) {
    if (new Date(s.startedAt).getTime() < cutoff) continue
    if (kind === 'all') mins += s.summary?.minutes ?? 0
    else {
      mins += s.activities
        .filter((a) => a.status === 'complete' && (a.kind === 'speaking-challenge' || a.kind === 'pronunciation'))
        .reduce((n, a) => n + a.estimatedMinutes, 0)
    }
  }
  for (const c of state.conversations) {
    if (new Date(c.startedAt).getTime() < cutoff) continue
    mins += c.minutes
  }
  return round(mins)
}

/* -------------------------------------------------------------- trends ---- */

export interface Trend {
  current: number
  previous: number
  delta: number
  deltaPct: number
  direction: 'up' | 'down' | 'flat'
}

export function trendOf(
  snapshots: ProgressSnapshot[],
  key: keyof ProgressSnapshot,
  window = 7,
): Trend {
  const nums = snapshots.map((s) => Number(s[key]) || 0)
  if (nums.length < 2) {
    const v = nums[0] ?? 0
    return { current: v, previous: v, delta: 0, deltaPct: 0, direction: 'flat' }
  }
  const current = nums[nums.length - 1]
  const previous = nums[Math.max(0, nums.length - 1 - window)]
  const delta = round(current - previous, 2)
  const deltaPct = previous ? round((delta / Math.abs(previous)) * 100) : 0
  return {
    current,
    previous,
    delta,
    deltaPct,
    direction: Math.abs(delta) < 0.001 ? 'flat' : delta > 0 ? 'up' : 'down',
  }
}

/** Skills moving fastest and skills that have stopped moving. */
export function skillMomentum(state: LucidState, days = 21): { improving: { id: SkillId; delta: number }[]; plateaued: SkillId[] } {
  const cutoff = Date.now() - days * 86400000
  const deltas: { id: SkillId; delta: number }[] = []
  for (const [id, score] of Object.entries(state.skills) as [SkillId, typeof state.skills[SkillId]][]) {
    const history = state.skillHistory.filter((h) => h.skillId === id)
    const older = [...history].reverse().find((h) => new Date(h.at).getTime() < cutoff) ?? history[0]
    if (!older) continue
    deltas.push({ id, delta: round(score.value - older.value, 1) })
  }
  deltas.sort((a, b) => b.delta - a.delta)
  return {
    improving: deltas.filter((d) => d.delta >= 2).slice(0, 4),
    plateaued: deltas.filter((d) => Math.abs(d.delta) < 1.2).slice(0, 3).map((d) => d.id),
  }
}

/* --------------------------------------------------------- weekly report -- */

export function buildWeeklyReport(state: LucidState, weekStartDate = startOfWeek()): WeeklyReport {
  const weekStart = toISODate(weekStartDate)
  const end = new Date(weekStartDate)
  end.setDate(end.getDate() + 6)
  const weekEnd = toISODate(end)

  const inWeek = <T extends { at?: string; startedAt?: string }>(x: T) => {
    const t = new Date(x.at ?? x.startedAt ?? 0).getTime()
    return t >= weekStartDate.getTime() && t <= end.getTime() + 86400000
  }

  const sessions = state.sessions.filter((s) => inWeek(s))
  const convos = state.conversations.filter((c) => inWeek(c))
  const practiceMinutes = round(sessions.reduce((n, s) => n + (s.summary?.minutes ?? 0), 0))
  const speakingMinutes = round(
    convos.reduce((n, c) => n + c.minutes, 0) +
      sessions.reduce(
        (n, s) => n + s.activities.filter((a) => a.kind === 'speaking-challenge' && a.status === 'complete').reduce((m, a) => m + a.estimatedMinutes, 0),
        0,
      ),
  )
  const wordsActivated = new Set(sessions.flatMap((s) => s.summary?.wordsActivated ?? [])).size

  const snaps = state.snapshots.filter((s) => s.date >= weekStart && s.date <= weekEnd)
  const before = state.snapshots.filter((s) => s.date < weekStart).slice(-1)[0]
  const first = snaps[0] ?? before ?? state.snapshots[0]
  const last = snaps[snaps.length - 1] ?? first

  const fillerChangePct = first?.fillerRate
    ? round(((last.fillerRate - first.fillerRate) / first.fillerRate) * 100)
    : 0

  const momentum = skillMomentum(state, 7)
  const persistent = [...state.errors]
    .filter((e) => e.status === 'active')
    .sort((a, b) => b.occurrences.length - a.occurrences.length)[0]

  const overused = Object.entries(state.overusedWords).sort((a, b) => b[1].count - a[1].count)[0]

  return {
    id: uid('wr'),
    weekStart,
    weekEnd,
    speakingMinutes,
    practiceMinutes,
    wordsActivated,
    grammarAccuracyStart: round(first?.grammarAccuracy ?? 0),
    grammarAccuracyEnd: round(last?.grammarAccuracy ?? 0),
    fillerChangePct,
    biggestImprovement: momentum.improving[0]
      ? `${SKILL_BY_ID[momentum.improving[0].id].label} moved ${momentum.improving[0].delta > 0 ? 'up' : 'down'} ${Math.abs(momentum.improving[0].delta)} points.`
      : 'Steady week — nothing moved sharply, which is normal after a fast stretch.',
    persistentWeakness: persistent
      ? `${persistent.label}: ${persistent.occurrences.length} occurrences and still active.`
      : 'No error pattern is recurring enough to call out.',
    vocabularyOpportunity: {
      overused: overused?.[0] ?? 'important',
      alternatives: alternativesFor(overused?.[0] ?? 'important'),
    },
    nextFocus: nextFocus(state),
    generatedAt: new Date().toISOString(),
  }
}

function alternativesFor(word: string): string[] {
  const matches = Object.values(LEXICON_BY_ID).filter((v) =>
    v.upgrades.some((u) => u.toLowerCase().includes(word.toLowerCase())),
  )
  if (matches.length) return matches.slice(0, 5).map((m) => m.word)
  return ['critical', 'significant', 'essential', 'meaningful', 'consequential']
}

function nextFocus(state: LucidState): string[] {
  const weakest = (Object.entries(state.skills) as [SkillId, typeof state.skills[SkillId]][])
    .filter(([, s]) => s.confidence > 0.2)
    .sort((a, b) => a[1].value - b[1].value)
    .slice(0, 2)
    .map(([id]) => SKILL_BY_ID[id].label)
  const err = [...state.errors].filter((e) => e.status === 'active').sort((a, b) => b.occurrences.length - a.occurrences.length)[0]
  return [...weakest, ...(err ? [err.label.toLowerCase()] : [])]
}

/* ----------------------------------------------------------- milestones --- */

/**
 * Celebrations are evidence-based or they do not happen. Every string here
 * quotes a number that came from the learner's own history.
 */
export function detectMilestones(state: LucidState, prev: LucidState | null): Milestone[] {
  const out: Milestone[] = []
  const now = new Date().toISOString()
  const push = (kind: Milestone['kind'], title: string, detail: string) =>
    out.push({ id: uid('ms'), title, detail, at: now, kind, seen: false })

  // Eliminated errors
  for (const e of state.errors) {
    const before = prev?.errors.find((p) => p.id === e.id)
    if (e.status === 'eliminated' && before?.status !== 'eliminated') {
      push('grammar', 'A mistake you no longer make', `You used to make this ${e.label.toLowerCase()} mistake regularly. You have not made it in your last ${e.cleanStreak} sentences.`)
    }
  }

  // Newly spontaneous vocabulary
  for (const [id, m] of Object.entries(state.vocabulary)) {
    const before = prev?.vocabulary[id]
    if (m.state === 'spontaneous' && before?.state !== 'spontaneous') {
      const word = LEXICON_BY_ID[id]?.word ?? id
      push('vocabulary', `You used "${word}" naturally`, `That is the first time "${word}" appeared in your English without anyone asking you to use it. That is the moment a word becomes yours.`)
    }
  }

  // Diversity vs the diagnostic baseline
  const baseline = state.snapshots[0]
  const latest = state.snapshots[state.snapshots.length - 1]
  if (baseline && latest && baseline !== latest && baseline.vocabularyDiversity > 0) {
    const change = round(((latest.vocabularyDiversity - baseline.vocabularyDiversity) / baseline.vocabularyDiversity) * 100)
    const already = state.milestones.some((m) => m.kind === 'skill' && m.title.includes('vocabulary variety'))
    if (change >= 20 && !already) {
      push('skill', 'Your vocabulary variety has widened', `You are now using ${change}% more vocabulary variety than in your initial assessment.`)
    }
  }

  // Filler reduction
  if (baseline && latest && baseline.fillerRate > 0.01) {
    const change = round(((baseline.fillerRate - latest.fillerRate) / baseline.fillerRate) * 100)
    const already = state.milestones.some((m) => m.title.includes('Filler words'))
    if (change >= 20 && !already) {
      push('fluency', 'Filler words are falling away', `Your filler-word usage has fallen ${change}% since your assessment.`)
    }
  }

  // Consistency
  const streak = state.streak.current
  if ([3, 7, 14, 30, 60, 100].includes(streak) && !state.milestones.some((m) => m.detail.includes(`${streak} days in a row`))) {
    push('consistency', `${streak} days in a row`, `You have practised ${streak} days in a row. Consistency is what moves these numbers.`)
  }

  return out
}

/** The comparison that carries the most emotional weight in the product. */
export function speakingComparison(state: LucidState) {
  const samples = [...state.speakingSamples].sort((a, b) => a.at.localeCompare(b.at))
  const first = samples.find((s) => s.isBaseline) ?? samples[0]
  const latest = samples[samples.length - 1]
  if (!first || !latest || first.id === latest.id) return null
  const pct = (a: number, b: number) => (a ? round(((b - a) / a) * 100) : 0)
  return {
    first,
    latest,
    days: daysBetween(toISODate(first.at), toISODate(latest.at)),
    deltas: {
      vocabularyDiversity: pct(first.metrics.vocabularyDiversity, latest.metrics.vocabularyDiversity),
      fillerRate: pct(first.metrics.fillerRate, latest.metrics.fillerRate),
      wordsPerMinute: pct(first.metrics.wordsPerMinute, latest.metrics.wordsPerMinute),
      meanSentenceLength: pct(first.metrics.meanSentenceLength, latest.metrics.meanSentenceLength),
      words: pct(first.metrics.words, latest.metrics.words),
      clauseDensity: pct(first.metrics.clauseDensity, latest.metrics.clauseDensity),
    },
  }
}
