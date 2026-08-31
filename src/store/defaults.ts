import {
  SKILL_IDS,
  type Achievement,
  type LucidState,
  type SkillId,
  type SkillScore,
  type ThemePref,
  type UserPreferences,
} from '@/types/model'
import { SCHEMA_VERSION, THEME_KEY } from './persist'

/**
 * The boot script in index.html stamps the theme from localStorage before React
 * runs. If the store then started at 'system' it would immediately overwrite
 * that stamp, producing a flash of the wrong theme, so the default is read from
 * the same key the boot script uses.
 */
function storedTheme(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'system'
  } catch {
    return 'system'
  }
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'system',
  // Overwritten per-instance in emptyState(); the constant stays a plain object
  // so it is safe to import and spread anywhere.
  dailyGoalMinutes: 15,
  reminders: true,
  reminderTime: '19:00',
  reduceMotion: false,
  captions: true,
  voiceEnabled: true,
  celebrateMilestones: true,
  largerLearnerText: false,
}

export function neutralSkills(at = new Date().toISOString()): Record<SkillId, SkillScore> {
  const out = {} as Record<SkillId, SkillScore>
  for (const id of SKILL_IDS) {
    out[id] = {
      skillId: id,
      value: 50,
      confidence: 0,
      difficulty: 3,
      updatedAt: at,
      recentOutcomes: [],
    }
  }
  return out
}

export const ACHIEVEMENT_DEFS: Omit<Achievement, 'unlockedAt' | 'progress'>[] = [
  { id: 'ach-first-session', title: 'First session', description: 'Complete your first practice session.', icon: 'Sparkles', target: 1 },
  { id: 'ach-retry-10', title: 'The retry habit', description: 'Redo 10 corrections from memory instead of moving on.', icon: 'RotateCcw', target: 10 },
  { id: 'ach-activate-10', title: 'Ten words activated', description: 'Move 10 words from passive to active use.', icon: 'BookOpen', target: 10 },
  { id: 'ach-spontaneous-5', title: 'Unprompted', description: 'Use 5 learned words without being asked to.', icon: 'Wand2', target: 5 },
  { id: 'ach-error-eliminated', title: 'Habit broken', description: 'Eliminate a recurring grammar mistake.', icon: 'CircleCheck', target: 1 },
  { id: 'ach-streak-7', title: 'Seven days', description: 'Practise seven days in a row.', icon: 'Flame', target: 7 },
  { id: 'ach-streak-30', title: 'Thirty days', description: 'Practise thirty days in a row.', icon: 'Flame', target: 30 },
  { id: 'ach-speaking-60', title: 'An hour of speaking', description: 'Speak English for 60 minutes in total.', icon: 'Mic', target: 60 },
  { id: 'ach-conversation-10', title: 'Ten conversations', description: 'Complete 10 coach conversations.', icon: 'MessagesSquare', target: 10 },
  { id: 'ach-hard-speaking', title: 'Under pressure', description: 'Finish a two-minute speaking challenge without stopping.', icon: 'Target', target: 1 },
]

export function defaultAchievements(): Achievement[] {
  return ACHIEVEMENT_DEFS.map((a) => ({ ...a, unlockedAt: null, progress: 0 }))
}

export function emptyState(): LucidState {
  return {
    schemaVersion: SCHEMA_VERSION,
    user: null,
    preferences: { ...DEFAULT_PREFERENCES, theme: storedTheme() },
    profile: {
      goals: [],
      context: '',
      nativeLanguage: '',
      interests: [],
      diagnosticCompletedAt: null,
      interpretation: '',
      headlineInsight: '',
    },
    skills: neutralSkills(),
    skillHistory: [],
    assessment: null,
    sessions: [],
    conversations: [],
    errors: [],
    vocabulary: {},
    savedPhrases: [],
    pronunciation: [],
    reviewItems: [],
    dailyGoals: [],
    xp: [],
    streak: { current: 0, longest: 0, lastPracticeDate: null, totalDays: 0 },
    achievements: defaultAchievements(),
    badges: [],
    reports: [],
    snapshots: [],
    speakingSamples: [],
    milestones: [],
    customScenarios: [],
    overusedWords: {},
  }
}

/** XP is motivational metadata. Only genuine learning behaviours earn it. */
export const XP_VALUES = {
  'objective-complete': 20,
  retry: 15,
  'spontaneous-use': 30,
  'error-eliminated': 60,
  consistency: 10,
  'hard-speaking': 25,
  'vocabulary-activated': 20,
  'phrase-reused': 15,
} as const

export function levelFor(xp: number): { level: number; into: number; needed: number; title: string } {
  // Gentle curve: levels come often early, then settle. Level is a label for
  // effort over time, not a claim about ability — skills carry that.
  let level = 1
  let remaining = xp
  let need = 150
  while (remaining >= need && level < 60) {
    remaining -= need
    level++
    need = Math.round(need * 1.14)
  }
  const titles = [
    'Getting started', 'Finding your voice', 'Building range', 'Gaining control',
    'Speaking with intent', 'Precise communicator', 'Confident communicator',
  ]
  return {
    level,
    into: remaining,
    needed: need,
    title: titles[Math.min(Math.floor((level - 1) / 4), titles.length - 1)],
  }
}
