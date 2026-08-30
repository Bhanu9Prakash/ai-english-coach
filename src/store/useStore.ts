/**
 * The application store.
 *
 * This is the only layer that touches persistence, and the only place where the
 * engines are composed into user-visible actions. Routes read state and call
 * actions; they never reach into storage or run an engine themselves.
 */
import { create } from 'zustand'
import { analyzeText, computeSpeechMetrics, findWeakWords } from '@/engines/analysis'
import { scoreAssessment, toSkillScores } from '@/engines/diagnostic'
import { recordFindings } from '@/engines/errorMemory'
import {
  buildSnapshot,
  buildWeeklyReport,
  detectMilestones,
  recomputeStreak,
} from '@/engines/progress'
import { createReviewItem, rewardSpontaneousUse, schedule, type Grade } from '@/engines/review'
import {
  applySpontaneousUse,
  detectSpontaneousUse,
  ensureMastery,
  recordAttempt,
  stateIndex,
} from '@/engines/vocabulary'
import { buildDailyPlan } from '@/engines/curriculum'
import { LEXICON_BY_ID, LEXICON_BY_WORD } from '@/data/lexicon'
import { today, toISODate } from '@/lib/date'
import { uid } from '@/lib/id'
import { round } from '@/lib/text'
import { putAudio } from '@/lib/audioStore'
import {
  clearState,
  currentSession,
  loadAccounts,
  loadState,
  saveAccounts,
  saveState,
  setSession,
  THEME_KEY,
  type StoredAccount,
} from './persist'
import { defaultAchievements, emptyState, levelFor, XP_VALUES } from './defaults'
import { buildDemoState } from '@/data/seed'
import type {
  Assessment,
  AssessmentResponse,
  ConversationSession,
  ExerciseAttempt,
  FeedbackItem,
  GoalId,
  LucidState,
  Milestone,
  PracticeActivity,
  PracticeSession,
  SavedPhrase,
  SessionLength,
  SkillId,
  SpeakingSample,
  ThemePref,
  UserPreferences,
  VocabularyMastery,
} from '@/types/model'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface StoreState {
  data: LucidState
  hydrated: boolean
  saveStatus: SaveStatus
  saveError: string | null
  /** Milestones queued for celebration, shown one at a time. */
  pendingMilestones: Milestone[]

  /* auth */
  signup: (name: string, email: string, opts?: { demo?: boolean }) => void
  login: (email: string) => boolean
  logout: () => void
  hydrate: () => void
  accounts: () => StoredAccount[]

  /* onboarding + diagnostic */
  setGoals: (goals: GoalId[]) => void
  setContext: (context: string, nativeLanguage?: string, interests?: string[]) => void
  startAssessment: () => void
  recordAssessmentResponse: (r: Omit<AssessmentResponse, 'id' | 'at'>) => void
  completeAssessment: () => void

  /* practice */
  startSession: (minutes: SessionLength) => PracticeSession
  activeSession: () => PracticeSession | null
  submitAttempt: (
    sessionId: string,
    activity: PracticeActivity,
    input: { response: string; modality: ExerciseAttempt['modality']; correct?: boolean; usedHint?: boolean; durationMs?: number; findings?: FeedbackItem[]; score?: number },
  ) => ExerciseAttempt
  submitRetry: (sessionId: string, attemptId: string, response: string, passed: boolean, matched: string[], missed: string[]) => void
  completeSession: (sessionId: string) => PracticeSession | null
  abandonSession: (sessionId: string) => void

  /* language work */
  ingestLanguage: (text: string, source: 'practice' | 'conversation' | 'writing' | 'say-it-better' | 'diagnostic', findings?: FeedbackItem[]) => void
  savePhrase: (phrase: string, meaning: string, from: string) => void
  removePhrase: (id: string) => void

  /* vocabulary + review */
  recordVocabAttempt: (wordId: string, input: { mode: 'recognition' | 'production'; correct: boolean; hinted: boolean; response: string; context: string }) => { activated: boolean; state: VocabularyMastery['state'] }
  addWordToLearning: (wordId: string, addedBy?: VocabularyMastery['addedBy']) => void
  gradeReviewItem: (itemId: string, grade: Grade, production: boolean) => void

  /* conversation */
  saveConversation: (c: ConversationSession) => void

  /* speaking */
  addSpeakingSample: (s: Omit<SpeakingSample, 'id' | 'metrics'> & { audio?: Blob | null }) => Promise<void>

  /* progress */
  refreshProgress: () => void
  generateWeeklyReport: () => void
  dismissMilestone: (id: string) => void

  /* settings */
  setPreference: <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => void
  setTheme: (theme: ThemePref) => void
  resetProgress: () => void
  loadDemoData: () => void
}

/* --------------------------------------------------------------- helpers -- */

let saveTimer: ReturnType<typeof setTimeout> | null = null

function persist(get: () => StoreState, set: (partial: Partial<StoreState>) => void) {
  const { data } = get()
  if (!data.user) return
  if (saveTimer) clearTimeout(saveTimer)
  set({ saveStatus: 'saving' })
  saveTimer = setTimeout(() => {
    const result = saveState(data.user!.id, get().data)
    set(
      result.ok
        ? { saveStatus: 'saved', saveError: null }
        : {
            saveStatus: 'error',
            saveError:
              result.reason === 'quota'
                ? 'Your browser storage is full, so new practice is not being saved. Clearing old site data will fix it.'
                : 'We could not save to this browser. Your current session still works, but progress may not persist.',
          },
    )
  }, 400)
}

const EMA = (prev: number, next: number, weight: number) => prev * (1 - weight) + next * weight

/** Fold new per-skill evidence into the model, appending to history. */
function applyScores(
  data: LucidState,
  scores: Partial<Record<SkillId, number>>,
  confidence: number,
  source: 'practice' | 'conversation' | 'writing' | 'review' | 'diagnostic',
): LucidState {
  const at = new Date().toISOString()
  const skills = { ...data.skills }
  const history = [...data.skillHistory]
  for (const [id, value] of Object.entries(scores) as [SkillId, number][]) {
    const current = skills[id]
    if (!current || value == null) continue
    // Weight by evidence strength — a one-line answer must not swing a skill.
    const weight = Math.min(0.34, 0.08 + confidence * 0.26)
    const next = round(EMA(current.value, value, weight), 1)
    skills[id] = {
      ...current,
      value: next,
      confidence: Math.min(1, current.confidence + confidence * 0.12),
      updatedAt: at,
    }
    if (Math.abs(next - current.value) >= 0.4) {
      history.push({ id: uid('snap'), skillId: id, value: next, at, source: source === 'diagnostic' ? 'diagnostic' : source })
    }
  }
  return { ...data, skills, skillHistory: history }
}

/** Adaptive difficulty: keep each skill in the 70–85% success band. */
function adaptDifficulty(data: LucidState, skillIds: SkillId[], correct: boolean): LucidState {
  const skills = { ...data.skills }
  for (const id of skillIds) {
    const s = skills[id]
    if (!s) continue
    const outcomes = [...s.recentOutcomes, correct ? 1 : 0].slice(-8)
    let difficulty = s.difficulty
    if (outcomes.length >= 5) {
      const rate = outcomes.reduce((a, b) => a + b, 0) / outcomes.length
      if (rate > 0.85) difficulty = Math.min(5, difficulty + 1)
      else if (rate < 0.6) difficulty = Math.max(1, difficulty - 1)
    }
    skills[id] = { ...s, recentOutcomes: outcomes.length >= 5 && difficulty !== s.difficulty ? [] : outcomes, difficulty }
  }
  return { ...data, skills }
}

function awardXp(data: LucidState, kind: keyof typeof XP_VALUES, reason: string): LucidState {
  return {
    ...data,
    xp: [...data.xp, { id: uid('xp'), amount: XP_VALUES[kind], reason, kind, at: new Date().toISOString() }],
  }
}

function refreshAchievements(data: LucidState): LucidState {
  const totalXpKinds = (kind: string) => data.xp.filter((x) => x.kind === kind).length
  const activeWords = Object.values(data.vocabulary).filter((m) => stateIndex(m.state) >= stateIndex('used_unaided')).length
  const spontaneous = Object.values(data.vocabulary).filter((m) => m.spontaneousUses > 0).length
  const speakingMinutes = data.conversations.reduce((n, c) => n + c.minutes, 0)
  const progressFor: Record<string, number> = {
    'ach-first-session': data.sessions.filter((s) => s.completedAt).length,
    'ach-retry-10': totalXpKinds('retry'),
    'ach-activate-10': activeWords,
    'ach-spontaneous-5': spontaneous,
    'ach-error-eliminated': data.errors.filter((e) => e.status === 'eliminated').length,
    'ach-streak-7': data.streak.longest,
    'ach-streak-30': data.streak.longest,
    'ach-speaking-60': Math.round(speakingMinutes),
    'ach-conversation-10': data.conversations.filter((c) => c.endedAt).length,
    'ach-hard-speaking': totalXpKinds('hard-speaking'),
  }
  const now = new Date().toISOString()
  const achievements = data.achievements.map((a) => {
    const progress = Math.min(progressFor[a.id] ?? a.progress, a.target)
    return {
      ...a,
      progress,
      unlockedAt: a.unlockedAt ?? (progress >= a.target ? now : null),
    }
  })
  return { ...data, achievements }
}

function markPractisedToday(data: LucidState, minutes: number, activities: number): LucidState {
  const date = today()
  const goals = [...data.dailyGoals]
  const i = goals.findIndex((g) => g.date === date)
  const target = data.preferences.dailyGoalMinutes
  if (i >= 0) {
    const g = goals[i]
    goals[i] = {
      ...g,
      minutesDone: round(g.minutesDone + minutes),
      activitiesDone: g.activitiesDone + activities,
      met: g.minutesDone + minutes >= target,
    }
  } else {
    goals.push({ date, targetMinutes: target, minutesDone: round(minutes), activitiesDone: activities, met: minutes >= target })
  }
  const streak = recomputeStreak(goals.filter((g) => g.minutesDone > 0).map((g) => g.date))
  return { ...data, dailyGoals: goals, streak }
}

/* ----------------------------------------------------------------- store -- */

export const useStore = create<StoreState>((set, get) => ({
  data: emptyState(),
  hydrated: false,
  saveStatus: 'idle',
  saveError: null,
  pendingMilestones: [],

  hydrate: () => {
    const userId = currentSession()
    if (!userId) return set({ hydrated: true })
    const loaded = loadState(userId)
    if (!loaded) return set({ hydrated: true })
    // The streak has to be recomputed on load: a day may have passed.
    const streak = recomputeStreak(loaded.dailyGoals.filter((g) => g.minutesDone > 0).map((g) => g.date))
    set({ data: { ...loaded, streak }, hydrated: true })
    try {
      localStorage.setItem(THEME_KEY, loaded.preferences.theme)
    } catch { /* non-fatal */ }
  },

  accounts: () => loadAccounts(),

  signup: (name, email, opts) => {
    const id = uid('user')
    const createdAt = new Date().toISOString()
    const account: StoredAccount = { id, name, email, createdAt }
    saveAccounts([...loadAccounts().filter((a) => a.email !== email), account])
    setSession(id)
    const base = opts?.demo ? buildDemoState() : emptyState()
    const data: LucidState = { ...base, user: { id, name, email, createdAt } }
    set({ data, hydrated: true })
    saveState(id, data)
  },

  login: (email) => {
    const account = loadAccounts().find((a) => a.email.toLowerCase() === email.toLowerCase())
    if (!account) return false
    setSession(account.id)
    const loaded = loadState(account.id)
    const data = loaded ?? { ...emptyState(), user: account }
    set({ data, hydrated: true })
    return true
  },

  logout: () => {
    setSession(null)
    set({ data: emptyState(), hydrated: true, pendingMilestones: [] })
  },

  /* ------------------------------------------------------------ onboarding */

  setGoals: (goals) => {
    set({ data: { ...get().data, profile: { ...get().data.profile, goals } } })
    persist(get, set)
  },

  setContext: (context, nativeLanguage, interests) => {
    const p = get().data.profile
    set({
      data: {
        ...get().data,
        profile: {
          ...p,
          context,
          nativeLanguage: nativeLanguage ?? p.nativeLanguage,
          interests: interests ?? p.interests,
        },
      },
    })
    persist(get, set)
  },

  startAssessment: () => {
    const assessment: Assessment = {
      id: uid('assess'),
      startedAt: new Date().toISOString(),
      completedAt: null,
      responses: [],
      resultScores: null,
    }
    set({ data: { ...get().data, assessment } })
    persist(get, set)
  },

  recordAssessmentResponse: (r) => {
    const data = get().data
    if (!data.assessment) return
    const response: AssessmentResponse = { ...r, id: uid('ar'), at: new Date().toISOString() }
    set({
      data: {
        ...data,
        assessment: { ...data.assessment, responses: [...data.assessment.responses, response] },
      },
    })
    persist(get, set)
  },

  completeAssessment: () => {
    let data = get().data
    if (!data.assessment) return
    const at = new Date().toISOString()
    const result = scoreAssessment(data.assessment.responses)

    data = {
      ...data,
      assessment: { ...data.assessment, completedAt: at, resultScores: result.scores },
      skills: toSkillScores(result, at),
      skillHistory: [
        ...data.skillHistory,
        ...Object.entries(result.scores).map(([skillId, value]) => ({
          id: uid('snap'),
          skillId: skillId as SkillId,
          value,
          at,
          source: 'diagnostic' as const,
        })),
      ],
      profile: {
        ...data.profile,
        diagnosticCompletedAt: at,
        interpretation: result.interpretation,
        headlineInsight: result.headlineInsight,
      },
    }

    // Everything the learner produced during the diagnostic is real evidence:
    // it seeds the error model, the overused-word profile and the review queue.
    for (const r of data.assessment!.responses) {
      if (!r.text || r.text.length < 12) continue
      const analysis = analyzeText(r.text, { modality: r.modality === 'speech' ? 'speech' : 'text' })
      const rec = recordFindings(data.errors, analysis.findings, {
        sentence: r.text,
        source: 'diagnostic',
        at,
      })
      data = { ...data, errors: rec.errors }
      data = mergeOverused(data, r.text)
    }

    // Seed the review queue from the top recurring errors.
    const reviewItems = [...data.reviewItems]
    for (const e of [...data.errors].sort((a, b) => b.occurrences.length - a.occurrences.length).slice(0, 4)) {
      const occ = e.occurrences[0]
      reviewItems.push(
        createReviewItem({
          type: 'grammar',
          refId: e.id,
          front: occ?.sentence ?? e.pattern,
          back: occ?.correction ?? e.explanation,
          productionPrompt: `Say a sentence about your own work that avoids this: ${e.label.toLowerCase()}.`,
          now: at,
        }),
      )
    }
    data = { ...data, reviewItems }

    const snapshot = buildSnapshot(data, toISODate(at))
    data = { ...data, snapshots: [...data.snapshots, snapshot] }
    data = refreshAchievements(data)

    set({ data })
    persist(get, set)
  },

  /* -------------------------------------------------------------- practice */

  startSession: (minutes) => {
    const data = get().data
    const activities = buildDailyPlan(data, minutes)
    const session: PracticeSession = {
      id: uid('sess'),
      startedAt: new Date().toISOString(),
      completedAt: null,
      plannedMinutes: minutes,
      activities,
      attempts: [],
      xpEarned: 0,
      summary: null,
    }
    set({ data: { ...data, sessions: [...data.sessions, session] } })
    persist(get, set)
    return session
  },

  activeSession: () => {
    const s = get().data.sessions
    return [...s].reverse().find((x) => !x.completedAt) ?? null
  },

  submitAttempt: (sessionId, activity, input) => {
    let data = get().data
    const at = new Date().toISOString()

    const analysis = input.findings
      ? null
      : analyzeText(input.response, {
          modality: input.modality === 'speech' ? 'speech' : 'text',
          expectedRegister: activity.skillIds.includes('professionalCommunication') ? 'professional' : undefined,
        })
    const findings = input.findings ?? analysis?.findings ?? []

    const attempt: ExerciseAttempt = {
      id: uid('att'),
      sessionId,
      activityId: activity.id,
      kind: activity.kind,
      format: activity.format,
      prompt: activity.payload.prompt,
      response: input.response,
      modality: input.modality,
      correct: input.correct ?? findings.filter((f) => f.class === 'incorrect').length === 0,
      score: input.score ?? (analysis ? Math.round((analysis.scores.grammar ?? 60 + (analysis.scores.clarity ?? 60)) / 2) : 60),
      usedHint: input.usedHint ?? false,
      durationMs: input.durationMs ?? 0,
      findings,
      at,
      retries: [],
    }

    data = {
      ...data,
      sessions: data.sessions.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              attempts: [...s.attempts, attempt],
              activities: s.activities.map((a) => (a.id === activity.id ? { ...a, status: 'complete' as const } : a)),
            }
          : s,
      ),
    }

    // Fold the evidence into the model.
    if (analysis) {
      data = applyScores(data, analysis.scores, analysis.confidence, 'practice')
      data = mergeOverused(data, input.response)
    }
    data = adaptDifficulty(data, activity.skillIds, attempt.correct)

    const rec = recordFindings(data.errors, findings, { sentence: input.response, source: 'practice', at })
    data = { ...data, errors: rec.errors }

    // Vocabulary the learner produced without being told to.
    const prompted = activity.payload.vocabularyIds ?? []
    const spontaneous = detectSpontaneousUse(input.response, data.vocabulary, prompted)
    for (const s of spontaneous) {
      const applied = applySpontaneousUse(data.vocabulary[s.wordId], at, `practice:${activity.kind}`)
      data = { ...data, vocabulary: { ...data.vocabulary, [s.wordId]: applied.mastery } }
      if (applied.promoted) {
        data = awardXp(data, 'spontaneous-use', `Used "${s.word}" without being asked`)
        data = {
          ...data,
          reviewItems: data.reviewItems.map((r) =>
            r.type === 'vocabulary' && r.refId === s.wordId
              ? { ...r, schedule: rewardSpontaneousUse(r.schedule) }
              : r,
          ),
        }
      }
    }

    data = awardXp(data, 'objective-complete', activity.title)
    if (activity.kind === 'speaking-challenge' && (activity.payload.seconds ?? 0) >= 120) {
      data = awardXp(data, 'hard-speaking', 'Completed a two-minute speaking challenge')
    }

    set({ data })
    persist(get, set)
    return attempt
  },

  submitRetry: (sessionId, attemptId, response, passed, matched, missed) => {
    let data = get().data
    const at = new Date().toISOString()
    data = {
      ...data,
      sessions: data.sessions.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              attempts: s.attempts.map((a) =>
                a.id === attemptId
                  ? {
                      ...a,
                      retries: [
                        ...a.retries,
                        { id: uid('retry'), response, passed, matchedTargets: matched, missedTargets: missed, at },
                      ],
                    }
                  : a,
              ),
            }
          : s,
      ),
    }
    // Retrying is the behaviour we most want to reinforce, so it earns XP
    // whether or not it succeeded — the attempt is the learning.
    data = awardXp(data, 'retry', passed ? 'Reproduced a correction from memory' : 'Attempted a correction from memory')
    if (passed) {
      const analysis = analyzeText(response, { modality: 'text' })
      data = applyScores(data, analysis.scores, analysis.confidence * 0.6, 'practice')
    }
    set({ data })
    persist(get, set)
  },

  completeSession: (sessionId) => {
    let data = get().data
    const before = data
    const session = data.sessions.find((s) => s.id === sessionId)
    if (!session) return null
    const at = new Date().toISOString()

    const completed = session.activities.filter((a) => a.status === 'complete')
    const minutes = Math.max(
      1,
      round((new Date(at).getTime() - new Date(session.startedAt).getTime()) / 60000),
    )
    const retries = session.attempts.reduce((n, a) => n + a.retries.length, 0)
    const correct = session.attempts.filter((a) => a.correct).length
    const wordsActivated = session.attempts
      .flatMap((a) => a.findings.map(() => ''))
      .filter(Boolean)
    const practised = completed.flatMap((a) => a.payload.requiredWords ?? [])

    const xpEarned = data.xp
      .filter((x) => new Date(x.at).getTime() >= new Date(session.startedAt).getTime())
      .reduce((n, x) => n + x.amount, 0)

    const summary = {
      activitiesCompleted: completed.length,
      minutes: Math.min(minutes, session.plannedMinutes * 3),
      skillIds: [...new Set(completed.flatMap((a) => a.skillIds))],
      wordsPractised: [...new Set(practised)],
      wordsActivated: [...new Set(wordsActivated)],
      mistakesImproved: session.attempts.filter((a) => a.retries.some((r) => r.passed)).length,
      retries,
      accuracy: session.attempts.length ? round((correct / session.attempts.length) * 100) : 0,
      headline: buildSessionHeadline(completed.length, retries, session.attempts.length ? round((correct / session.attempts.length) * 100) : 0),
    }

    data = {
      ...data,
      sessions: data.sessions.map((s) => (s.id === sessionId ? { ...s, completedAt: at, summary, xpEarned } : s)),
    }
    data = markPractisedToday(data, summary.minutes, completed.length)
    if (data.streak.current > before.streak.current && data.streak.current > 1) {
      data = awardXp(data, 'consistency', `${data.streak.current}-day streak`)
    }
    data = refreshAchievements(data)
    data = { ...data, snapshots: upsertSnapshot(data) }

    const milestones = detectMilestones(data, before)
    data = { ...data, milestones: [...data.milestones, ...milestones] }

    set({ data, pendingMilestones: [...get().pendingMilestones, ...milestones] })
    persist(get, set)
    return data.sessions.find((s) => s.id === sessionId) ?? null
  },

  abandonSession: (sessionId) => {
    const data = get().data
    const session = data.sessions.find((s) => s.id === sessionId)
    // An untouched session is discarded; a partial one is kept — the learner
    // did the work, and history should say so.
    if (!session) return
    if (!session.attempts.length) {
      set({ data: { ...data, sessions: data.sessions.filter((s) => s.id !== sessionId) } })
    } else {
      get().completeSession(sessionId)
    }
    persist(get, set)
  },

  /* ------------------------------------------------------- language intake */

  ingestLanguage: (text, source, providedFindings) => {
    let data = get().data
    const at = new Date().toISOString()
    const analysis = analyzeText(text, { modality: source === 'conversation' ? 'speech' : 'text' })
    const findings = providedFindings ?? analysis.findings

    const rec = recordFindings(data.errors, findings, {
      sentence: text,
      source: source === 'diagnostic' ? 'diagnostic' : source,
      at,
    })
    data = { ...data, errors: rec.errors }
    data = applyScores(data, analysis.scores, analysis.confidence, source === 'conversation' ? 'conversation' : 'writing')
    data = mergeOverused(data, text)

    for (const e of rec.eliminated) {
      data = awardXp(data, 'error-eliminated', `Stopped making: ${e.label}`)
    }
    // A newly persistent error becomes a scheduled review item automatically.
    for (const e of rec.newlyPersistent) {
      if (data.reviewItems.some((r) => r.refId === e.id)) continue
      data = {
        ...data,
        reviewItems: [
          ...data.reviewItems,
          createReviewItem({
            type: 'grammar',
            refId: e.id,
            front: e.occurrences[0]?.sentence ?? e.pattern,
            back: e.occurrences[0]?.correction ?? e.explanation,
            productionPrompt: `Produce a sentence that avoids this pattern: ${e.pattern}.`,
            now: at,
          }),
        ],
      }
    }

    const spontaneous = detectSpontaneousUse(text, data.vocabulary)
    for (const s of spontaneous) {
      const applied = applySpontaneousUse(data.vocabulary[s.wordId], at, source)
      data = { ...data, vocabulary: { ...data.vocabulary, [s.wordId]: applied.mastery } }
      if (applied.promoted) data = awardXp(data, 'spontaneous-use', `Used "${s.word}" spontaneously`)
    }

    set({ data })
    persist(get, set)
  },

  savePhrase: (phrase, meaning, from) => {
    let data = get().data
    if (data.savedPhrases.some((p) => p.phrase.toLowerCase() === phrase.toLowerCase())) return
    const at = new Date().toISOString()
    const item: SavedPhrase = {
      id: uid('phrase'),
      phrase,
      meaning,
      register: LEXICON_BY_WORD[phrase.toLowerCase()]?.register ?? 'neutral',
      savedFrom: from,
      at,
      timesReused: 0,
    }
    data = {
      ...data,
      savedPhrases: [item, ...data.savedPhrases],
      reviewItems: [
        ...data.reviewItems,
        createReviewItem({
          type: 'phrase',
          refId: item.id,
          front: phrase,
          back: meaning,
          productionPrompt: `Use "${phrase}" naturally in a sentence about your own work.`,
          now: at,
        }),
      ],
    }
    // A saved phrase that matches a lexicon entry also enters the vocabulary graph.
    const entry = LEXICON_BY_WORD[phrase.toLowerCase().split(/\s+/)[0]]
    if (entry && !data.vocabulary[entry.id]) {
      data = {
        ...data,
        vocabulary: { ...data.vocabulary, [entry.id]: ensureMastery(data.vocabulary, entry.id, at, 'saved') },
      }
    }
    set({ data })
    persist(get, set)
  },

  removePhrase: (id) => {
    const data = get().data
    set({
      data: {
        ...data,
        savedPhrases: data.savedPhrases.filter((p) => p.id !== id),
        reviewItems: data.reviewItems.filter((r) => r.refId !== id),
      },
    })
    persist(get, set)
  },

  /* ------------------------------------------------------------ vocabulary */

  addWordToLearning: (wordId, addedBy = 'curriculum') => {
    let data = get().data
    if (data.vocabulary[wordId]) return
    const at = new Date().toISOString()
    const item = LEXICON_BY_ID[wordId]
    if (!item) return
    data = {
      ...data,
      vocabulary: { ...data.vocabulary, [wordId]: ensureMastery(data.vocabulary, wordId, at, addedBy) },
      reviewItems: [
        ...data.reviewItems,
        createReviewItem({
          type: 'vocabulary',
          refId: wordId,
          front: item.word,
          back: item.meaning,
          productionPrompt: `Use "${item.collocations[0] ?? item.word}" in a sentence of your own.`,
          now: at,
        }),
      ],
    }
    set({ data })
    persist(get, set)
  },

  recordVocabAttempt: (wordId, input) => {
    let data = get().data
    const at = new Date().toISOString()
    const existing = data.vocabulary[wordId] ?? ensureMastery(data.vocabulary, wordId, at)
    const outcome = recordAttempt(existing, { wordId, at, ...input })
    data = { ...data, vocabulary: { ...data.vocabulary, [wordId]: outcome.mastery } }
    if (outcome.activated) {
      data = awardXp(data, 'vocabulary-activated', `Activated "${LEXICON_BY_ID[wordId]?.word ?? wordId}"`)
    }
    data = adaptDifficulty(data, ['activeVocabulary', 'vocabularyRecognition'], input.correct)
    data = refreshAchievements(data)
    set({ data })
    persist(get, set)
    return { activated: outcome.activated, state: outcome.newState }
  },

  gradeReviewItem: (itemId, grade, production) => {
    let data = get().data
    const item = data.reviewItems.find((r) => r.id === itemId)
    if (!item) return
    data = {
      ...data,
      reviewItems: data.reviewItems.map((r) =>
        r.id === itemId ? { ...r, schedule: schedule(r.schedule, grade, { production }) } : r,
      ),
    }
    if (item.type === 'vocabulary' && data.vocabulary[item.refId]) {
      const outcome = recordAttempt(data.vocabulary[item.refId], {
        wordId: item.refId,
        mode: production ? 'production' : 'recognition',
        correct: grade >= 3,
        hinted: false,
        response: '',
        context: 'review',
        at: new Date().toISOString(),
      })
      data = { ...data, vocabulary: { ...data.vocabulary, [item.refId]: outcome.mastery } }
      if (outcome.activated) data = awardXp(data, 'vocabulary-activated', `Activated "${LEXICON_BY_ID[item.refId]?.word}"`)
    }
    if (item.type === 'phrase' && grade >= 4) {
      data = {
        ...data,
        savedPhrases: data.savedPhrases.map((p) => (p.id === item.refId ? { ...p, timesReused: p.timesReused + 1 } : p)),
      }
      data = awardXp(data, 'phrase-reused', 'Reused a saved phrase')
    }
    set({ data })
    persist(get, set)
  },

  /* ---------------------------------------------------------- conversation */

  saveConversation: (c) => {
    let data = get().data
    const before = data
    const existing = data.conversations.findIndex((x) => x.id === c.id)
    data = {
      ...data,
      conversations:
        existing >= 0
          ? data.conversations.map((x) => (x.id === c.id ? c : x))
          : [...data.conversations, c],
    }
    if (c.endedAt) {
      const learnerText = c.turns.filter((t) => t.role === 'learner').map((t) => t.text).join(' ')
      if (learnerText.length > 20) {
        const analysis = analyzeText(learnerText, { modality: 'speech' })
        data = applyScores(data, analysis.scores, analysis.confidence, 'conversation')
        data = mergeOverused(data, learnerText)
        const rec = recordFindings(data.errors, c.silentFindings, {
          sentence: learnerText,
          source: 'conversation',
          at: c.endedAt,
        })
        data = { ...data, errors: rec.errors }
        for (const e of rec.eliminated) data = awardXp(data, 'error-eliminated', `Stopped making: ${e.label}`)
      }
      data = markPractisedToday(data, c.minutes, 1)
      data = refreshAchievements(data)
      data = { ...data, snapshots: upsertSnapshot(data) }
      const milestones = detectMilestones(data, before)
      data = { ...data, milestones: [...data.milestones, ...milestones] }
      set({ data, pendingMilestones: [...get().pendingMilestones, ...milestones] })
    } else {
      set({ data })
    }
    persist(get, set)
  },

  /* -------------------------------------------------------------- speaking */

  addSpeakingSample: async (input) => {
    const metrics = computeSpeechMetrics(input.transcript, input.durationMs)
    let audioKey: string | null = null
    if (input.audio) {
      audioKey = uid('audio')
      const stored = await putAudio(audioKey, input.audio)
      if (!stored) audioKey = null
    }
    const sample: SpeakingSample = {
      id: uid('sample'),
      promptId: input.promptId,
      prompt: input.prompt,
      transcript: input.transcript,
      durationMs: input.durationMs,
      audioKey,
      at: input.at,
      metrics,
      isBaseline: input.isBaseline,
    }
    const data = get().data
    set({ data: { ...data, speakingSamples: [...data.speakingSamples, sample] } })
    persist(get, set)
  },

  /* -------------------------------------------------------------- progress */

  refreshProgress: () => {
    const data = get().data
    if (!data.user) return
    set({ data: { ...data, snapshots: upsertSnapshot(data) } })
    persist(get, set)
  },

  generateWeeklyReport: () => {
    const data = get().data
    const report = buildWeeklyReport(data)
    const existing = data.reports.findIndex((r) => r.weekStart === report.weekStart)
    const reports = existing >= 0
      ? data.reports.map((r) => (r.weekStart === report.weekStart ? report : r))
      : [...data.reports, report]
    set({ data: { ...data, reports } })
    persist(get, set)
  },

  dismissMilestone: (id) => {
    const data = get().data
    set({
      data: { ...data, milestones: data.milestones.map((m) => (m.id === id ? { ...m, seen: true } : m)) },
      pendingMilestones: get().pendingMilestones.filter((m) => m.id !== id),
    })
    persist(get, set)
  },

  /* -------------------------------------------------------------- settings */

  setPreference: (key, value) => {
    const data = get().data
    set({ data: { ...data, preferences: { ...data.preferences, [key]: value } } })
    persist(get, set)
  },

  setTheme: (theme) => {
    get().setPreference('theme', theme)
    try { localStorage.setItem(THEME_KEY, theme) } catch { /* non-fatal */ }
  },

  resetProgress: () => {
    const data = get().data
    if (!data.user) return
    const fresh: LucidState = {
      ...emptyState(),
      user: data.user,
      preferences: data.preferences,
      achievements: defaultAchievements(),
    }
    clearState(data.user.id)
    set({ data: fresh })
    saveState(data.user.id, fresh)
  },

  loadDemoData: () => {
    const data = get().data
    if (!data.user) return
    const demo = { ...buildDemoState(), user: data.user, preferences: data.preferences }
    set({ data: demo })
    saveState(data.user.id, demo)
  },
}))

/* ---------------------------------------------------------------- helpers - */

function mergeOverused(data: LucidState, text: string): LucidState {
  const hits = findWeakWords(text)
  if (!hits.length) return data
  const overused = { ...data.overusedWords }
  for (const h of hits) {
    const prev = overused[h.word] ?? { count: 0, examples: [] as string[] }
    overused[h.word] = {
      count: prev.count + h.count,
      examples: [...new Set([...h.examples, ...prev.examples])].slice(0, 5),
    }
  }
  return { ...data, overusedWords: overused }
}

/** One snapshot per day, updated in place; earlier days are never rewritten. */
function upsertSnapshot(data: LucidState) {
  const snap = buildSnapshot(data)
  const i = data.snapshots.findIndex((s) => s.date === snap.date)
  if (i >= 0) {
    const next = [...data.snapshots]
    next[i] = { ...snap, id: data.snapshots[i].id }
    return next
  }
  return [...data.snapshots, snap]
}

function buildSessionHeadline(activities: number, retries: number, accuracy: number): string {
  if (retries >= 2) return `${activities} activities, and you redid ${retries} corrections from memory.`
  if (accuracy >= 85) return `${activities} activities at ${accuracy}% accuracy — that is above your target band.`
  if (accuracy < 60) return `${activities} activities. This was a hard set; the next one adapts down.`
  return `${activities} activities completed at ${accuracy}% accuracy.`
}

/* ------------------------------------------------------------- selectors -- */

export const useData = () => useStore((s) => s.data)
export const useUser = () => useStore((s) => s.data.user)
export const usePreferences = () => useStore((s) => s.data.preferences)
export const useSkills = () => useStore((s) => s.data.skills)

export function useLevel() {
  const xp = useStore((s) => s.data.xp)
  const total = xp.reduce((n, t) => n + t.amount, 0)
  return { total, ...levelFor(total) }
}

export function hasDiagnostic(data: LucidState): boolean {
  return Boolean(data.profile.diagnosticCompletedAt)
}
