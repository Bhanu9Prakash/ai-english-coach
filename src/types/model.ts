/**
 * Lucid data model.
 *
 * Rule that governs this file: history is append-only. SkillSnapshot,
 * ProgressSnapshot, ExerciseAttempt and SpeakingSample are written once and
 * never mutated, because "how I spoke three months ago" is the product's most
 * valuable asset and it only exists if we refuse to overwrite it.
 */

export type ISODate = string // YYYY-MM-DD
export type ISOTime = string // full ISO timestamp

export type CEFR = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'

/* ---------------------------------------------------------------- skills -- */

export const SKILL_IDS = [
  'grammar',
  'activeVocabulary',
  'vocabularyRange',
  'vocabularyRecognition',
  'sentenceConstruction',
  'sentenceVariety',
  'speakingFluency',
  'pronunciation',
  'clarity',
  'concision',
  'coherence',
  'naturalness',
  'listening',
  'writing',
  'professionalCommunication',
  'conversationalCommunication',
  'confidence',
  'registerAndTone',
  'argumentation',
  'storytelling',
  'verbalPrecision',
  'communicationComplexity',
] as const

export type SkillId = (typeof SKILL_IDS)[number]

export type SkillGroup = 'mechanics' | 'vocabulary' | 'speaking' | 'message' | 'applied'

export interface SkillMeta {
  id: SkillId
  label: string
  group: SkillGroup
  /** Shown in the profile so a dimension never reads as jargon. */
  blurb: string
}

export interface SkillScore {
  skillId: SkillId
  /** 0–100. Continuous; CEFR is derived from it, not the other way round. */
  value: number
  /** 0–1. How much evidence stands behind the estimate. */
  confidence: number
  /** Independent difficulty setting per skill, 1 (most scaffolded) – 5. */
  difficulty: number
  updatedAt: ISOTime
  /** Rolling window of recent outcomes, used for the 70–85% success band. */
  recentOutcomes: number[]
}

/** Append-only. One row per meaningful update. */
export interface SkillSnapshot {
  id: string
  skillId: SkillId
  value: number
  at: ISOTime
  source: 'diagnostic' | 'practice' | 'conversation' | 'writing' | 'review'
}

/* ------------------------------------------------------------ user/profile - */

export type GoalId =
  | 'speak-confidently'
  | 'professional'
  | 'grammar'
  | 'vocabulary'
  | 'pronunciation'
  | 'interviews'
  | 'writing'
  | 'natural'
  | 'explain-ideas'
  | 'presentations'
  | 'everyday'
  | 'everything'

export type ThemePref = 'light' | 'dark' | 'system'
export type SessionLength = 5 | 15 | 30 | 60

export interface User {
  id: string
  name: string
  email: string
  createdAt: ISOTime
}

export interface UserPreferences {
  theme: ThemePref
  dailyGoalMinutes: SessionLength
  reminders: boolean
  reminderTime: string
  reduceMotion: boolean
  captions: boolean
  voiceEnabled: boolean
  celebrateMilestones: boolean
  /** Larger type for learner sentences. */
  largerLearnerText: boolean
}

export interface LearnerProfile {
  goals: GoalId[]
  /** Free text: "backend engineer at a fintech", used to personalise scenarios. */
  context: string
  nativeLanguage: string
  interests: string[]
  diagnosticCompletedAt: ISOTime | null
  /** Written interpretation produced by the diagnostic engine. */
  interpretation: string
  headlineInsight: string
}

/* -------------------------------------------------------------- assessment - */

export type AssessmentStageId =
  | 'speaking'
  | 'writing'
  | 'reconstruction'
  | 'vocabulary'
  | 'situational'

export interface Assessment {
  id: string
  startedAt: ISOTime
  completedAt: ISOTime | null
  responses: AssessmentResponse[]
  /** Skill values produced at the end, kept so we can diff against them later. */
  resultScores: Record<SkillId, number> | null
}

export interface AssessmentResponse {
  id: string
  stage: AssessmentStageId
  promptId: string
  prompt: string
  /** Transcript for speaking, raw text otherwise. */
  text: string
  modality: 'speech' | 'text' | 'choice'
  choiceId?: string
  durationMs?: number
  audioKey?: string
  at: ISOTime
}

/* ---------------------------------------------------------------- practice - */

export type ActivityKind =
  | 'grammar-fix'
  | 'vocabulary-activation'
  | 'speaking-challenge'
  | 'scenario'
  | 'say-it-better'
  | 'sentence-expansion'
  | 'thought-structure'
  | 'review'
  | 'writing'
  | 'pronunciation'
  | 'collocation'
  | 'listening'

export type ExerciseFormat =
  | 'rewrite'
  | 'speak'
  | 'write'
  | 'multiple-choice'
  | 'contextual-choice'
  | 'fill-blank'
  | 'word-order'
  | 'match'
  | 'recall'
  | 'shadow'
  | 'respond'
  | 'expand'
  | 'structure'
  | 'replace-weak-word'

export interface PracticeActivity {
  id: string
  kind: ActivityKind
  format: ExerciseFormat
  title: string
  /** One line explaining why *this learner* is seeing this, from their own data. */
  rationale: string
  estimatedMinutes: number
  skillIds: SkillId[]
  difficulty: number
  payload: ActivityPayload
  status: 'pending' | 'active' | 'complete' | 'skipped'
}

export interface ActivityPayload {
  prompt: string
  /** The learner's own sentence, when the exercise is built from their history. */
  source?: string
  target?: string
  options?: { id: string; text: string; correct?: boolean; note?: string }[]
  hint?: string
  /** Words the learner must actually use in their answer. */
  requiredWords?: string[]
  vocabularyIds?: string[]
  errorId?: string
  scenarioId?: string
  reviewItemIds?: string[]
  ladder?: string[]
  framework?: string
  seconds?: number
}

export interface PracticeSession {
  id: string
  startedAt: ISOTime
  completedAt: ISOTime | null
  plannedMinutes: SessionLength
  activities: PracticeActivity[]
  attempts: ExerciseAttempt[]
  xpEarned: number
  /** Summary metrics stored so history never needs recomputation. */
  summary: SessionSummary | null
}

export interface SessionSummary {
  activitiesCompleted: number
  minutes: number
  skillIds: SkillId[]
  wordsPractised: string[]
  wordsActivated: string[]
  mistakesImproved: number
  retries: number
  accuracy: number
  headline: string
}

export interface ExerciseAttempt {
  id: string
  sessionId: string | null
  activityId: string
  kind: ActivityKind
  format: ExerciseFormat
  prompt: string
  response: string
  modality: 'speech' | 'text' | 'choice'
  correct: boolean
  score: number
  usedHint: boolean
  durationMs: number
  findings: FeedbackItem[]
  at: ISOTime
  retries: RetryAttempt[]
}

export interface RetryAttempt {
  id: string
  response: string
  /** Did the retry contain the features the correction was about? */
  passed: boolean
  matchedTargets: string[]
  missedTargets: string[]
  at: ISOTime
}

/* ---------------------------------------------------------------- feedback - */

/**
 * Four classes, kept strictly distinct. A style preference must never be
 * presented with the weight of a grammar error.
 */
export type FeedbackClass = 'incorrect' | 'unnatural' | 'imprecise' | 'optional'

export type FeedbackCategory =
  | 'articles'
  | 'tense'
  | 'prepositions'
  | 'agreement'
  | 'countability'
  | 'word-order'
  | 'auxiliaries'
  | 'conditionals'
  | 'pronouns'
  | 'relative-clauses'
  | 'punctuation'
  | 'determiners'
  | 'fragments'
  | 'conjunctions'
  | 'plurals'
  | 'comparatives'
  | 'infinitive-gerund'
  | 'collocation'
  | 'word-choice'
  | 'register'
  | 'redundancy'
  | 'filler'
  | 'clarity'
  | 'coherence'
  | 'concision'

export interface FeedbackItem {
  id: string
  class: FeedbackClass
  category: FeedbackCategory
  /** The exact substring in the learner's text. */
  span: string
  start: number
  end: number
  suggestion: string
  /** Short, specific, no invented rules. */
  why: string
  skillIds: SkillId[]
  /** Priority: meaning > clarity > naturalness > grammar > vocab > style. */
  priority: number
}

/* ----------------------------------------------------------- error memory -- */

export interface GrammarError {
  id: string
  category: FeedbackCategory
  label: string
  /** The pattern in the learner's own words, e.g. "didn't + past tense". */
  pattern: string
  explanation: string
  occurrences: GrammarErrorOccurrence[]
  firstSeen: ISOTime
  lastSeen: ISOTime
  /** Clean sentences produced since the last occurrence. */
  cleanStreak: number
  status: 'active' | 'improving' | 'eliminated'
  eliminatedAt: ISOTime | null
  targetedLessons: number
}

export interface GrammarErrorOccurrence {
  id: string
  sentence: string
  span: string
  correction: string
  at: ISOTime
  source: 'diagnostic' | 'practice' | 'conversation' | 'writing' | 'say-it-better'
}

/* ------------------------------------------------------------- vocabulary -- */

export type VocabState =
  | 'encountered'
  | 'recognized'
  | 'understood'
  | 'attempted'
  | 'used_with_help'
  | 'used_unaided'
  | 'used_across_contexts'
  | 'spontaneous'
  | 'mastered'

export type Register = 'neutral' | 'casual' | 'professional' | 'academic' | 'diplomatic'

export interface VocabularyItem {
  id: string
  word: string
  pos: string
  cefr: CEFR
  meaning: string
  register: Register
  /** Chunks, not definitions — "significant improvement", not "= important". */
  collocations: string[]
  examples: string[]
  synonyms: string[]
  antonyms: string[]
  family: string[]
  /** Weak words this is a precision upgrade for. */
  upgrades: string[]
  nuance: string
  pronunciation: string
  topics: string[]
}

export interface VocabularyMastery {
  wordId: string
  state: VocabState
  /** Distinct contexts the learner has produced it in. */
  contexts: string[]
  exposures: VocabularyExposure[]
  attempts: VocabularyAttempt[]
  firstSeen: ISOTime
  lastPractised: ISOTime
  /** Times produced without any prompt to use it. */
  spontaneousUses: number
  addedBy: 'coach' | 'saved' | 'curriculum'
}

export interface VocabularyExposure {
  id: string
  at: ISOTime
  source: 'reading' | 'coach' | 'exercise' | 'conversation' | 'say-it-better'
  context: string
}

export interface VocabularyAttempt {
  id: string
  at: ISOTime
  mode: 'recognition' | 'production'
  correct: boolean
  hinted: boolean
  response: string
  context: string
}

export interface SavedPhrase {
  id: string
  phrase: string
  meaning: string
  register: Register
  savedFrom: string
  at: ISOTime
  timesReused: number
}

/* ---------------------------------------------------------- pronunciation -- */

export interface PronunciationIssue {
  id: string
  sound: string
  label: string
  examples: string[]
  occurrences: number
  lastSeen: ISOTime
  improvement: number
  status: 'active' | 'improving' | 'resolved'
}

/* ---------------------------------------------------------------- review --- */

export type ReviewItemType =
  | 'vocabulary'
  | 'grammar'
  | 'phrase'
  | 'collocation'
  | 'pattern'
  | 'pronunciation'

export interface ReviewItem {
  id: string
  type: ReviewItemType
  refId: string
  front: string
  back: string
  /** Production prompts outrank recognition prompts and are weighted heavier. */
  productionPrompt: string
  schedule: ReviewSchedule
  createdAt: ISOTime
}

export interface ReviewSchedule {
  dueAt: ISOTime
  intervalDays: number
  easeFactor: number
  repetitions: number
  lapses: number
  lastReviewedAt: ISOTime | null
  lastGrade: 0 | 1 | 2 | 3 | 4 | 5 | null
}

/* ---------------------------------------------------------- conversation --- */

export type ScenarioCategory = 'everyday' | 'workplace' | 'career' | 'advanced'

export interface Scenario {
  id: string
  category: ScenarioCategory
  title: string
  situation: string
  /** Who the AI plays. */
  role: string
  objective: string
  difficulty: number
  skillIds: SkillId[]
  openingLine: string
  /** Beats the coach steers toward, so a conversation has shape. */
  beats: string[]
  targetLanguage: string[]
  generated?: boolean
  rationale?: string
}

export interface ConversationSession {
  id: string
  scenarioId: string
  scenarioTitle: string
  startedAt: ISOTime
  endedAt: ISOTime | null
  turns: ConversationTurn[]
  /** Tracked silently during the conversation; surfaced only at the end. */
  silentFindings: FeedbackItem[]
  feedback: ConversationFeedback | null
  minutes: number
  mode: 'voice' | 'text'
}

export interface ConversationTurn {
  id: string
  role: 'coach' | 'learner'
  text: string
  at: ISOTime
  audioKey?: string
  /** Attached to learner turns; never shown mid-conversation. */
  findings?: FeedbackItem[]
  beat?: string
}

export interface ConversationFeedback {
  didWell: string[]
  improvements: { title: string; detail: string; example?: string }[]
  upgrades: { original: string; better: string; why: string }[]
  vocabularySuggestions: string[]
  grammarPattern: { label: string; detail: string } | null
  pronunciationNote: string | null
  retrySegment: { turnId: string; prompt: string; original: string } | null
  metrics: {
    turns: number
    wordsPerTurn: number
    vocabularyDiversity: number
    fillerRate: number
    accuracy: number
  }
}

/* --------------------------------------------------------------- speaking -- */

export interface SpeakingSample {
  id: string
  promptId: string
  prompt: string
  transcript: string
  durationMs: number
  audioKey: string | null
  at: ISOTime
  metrics: SpeechMetrics
  /** Marks the diagnostic baseline so "then vs now" always has a left side. */
  isBaseline: boolean
}

export interface SpeechMetrics {
  words: number
  wordsPerMinute: number
  fillerCount: number
  fillerRate: number
  hedgeCount: number
  pauses: number
  selfCorrections: number
  repeatedPhrases: number
  incompleteSentences: number
  vocabularyDiversity: number
  rareWordShare: number
  meanSentenceLength: number
  sentenceLengthVariance: number
  clauseDensity: number
  coherenceScore: number
  clarityScore: number
}

/* ------------------------------------------------------- gamification ----- */

export interface DailyGoal {
  date: ISODate
  targetMinutes: number
  minutesDone: number
  activitiesDone: number
  met: boolean
}

export interface XPTransaction {
  id: string
  amount: number
  reason: string
  /** Only meaningful learning behaviours earn XP. */
  kind:
    | 'objective-complete'
    | 'retry'
    | 'spontaneous-use'
    | 'error-eliminated'
    | 'consistency'
    | 'hard-speaking'
    | 'vocabulary-activated'
    | 'phrase-reused'
  at: ISOTime
}

export interface Streak {
  current: number
  longest: number
  lastPracticeDate: ISODate | null
  totalDays: number
}

export interface Achievement {
  id: string
  title: string
  description: string
  icon: string
  unlockedAt: ISOTime | null
  progress: number
  target: number
  /** Evidence-based achievements quote the learner's own numbers. */
  evidence?: string
}

export interface Badge {
  id: string
  title: string
  tier: 'bronze' | 'silver' | 'gold'
  earnedAt: ISOTime
}

/* ---------------------------------------------------------------- reports -- */

export interface WeeklyReport {
  id: string
  weekStart: ISODate
  weekEnd: ISODate
  speakingMinutes: number
  practiceMinutes: number
  wordsActivated: number
  grammarAccuracyStart: number
  grammarAccuracyEnd: number
  fillerChangePct: number
  biggestImprovement: string
  persistentWeakness: string
  vocabularyOpportunity: { overused: string; alternatives: string[] }
  nextFocus: string[]
  generatedAt: ISOTime
}

export interface ProgressSnapshot {
  id: string
  date: ISODate
  activeVocabulary: number
  passiveVocabulary: number
  vocabularyDiversity: number
  grammarAccuracy: number
  fillerRate: number
  speakingMinutes: number
  practiceMinutes: number
  meanSentenceLength: number
  clarityScore: number
  recurringErrors: number
  xp: number
}

/* ------------------------------------------------------------- milestones - */

export interface Milestone {
  id: string
  title: string
  detail: string
  at: ISOTime
  kind: 'vocabulary' | 'grammar' | 'fluency' | 'consistency' | 'skill'
  seen: boolean
}

/* ------------------------------------------------------------- root state -- */

export interface LucidState {
  schemaVersion: number
  user: User | null
  preferences: UserPreferences
  profile: LearnerProfile
  skills: Record<SkillId, SkillScore>
  skillHistory: SkillSnapshot[]
  assessment: Assessment | null
  sessions: PracticeSession[]
  conversations: ConversationSession[]
  errors: GrammarError[]
  vocabulary: Record<string, VocabularyMastery>
  savedPhrases: SavedPhrase[]
  pronunciation: PronunciationIssue[]
  reviewItems: ReviewItem[]
  dailyGoals: DailyGoal[]
  xp: XPTransaction[]
  streak: Streak
  achievements: Achievement[]
  badges: Badge[]
  reports: WeeklyReport[]
  snapshots: ProgressSnapshot[]
  speakingSamples: SpeakingSample[]
  milestones: Milestone[]
  customScenarios: Scenario[]
  /** Words the learner leans on, with counts — powers the precision nudges. */
  overusedWords: Record<string, { count: number; examples: string[] }>
}
