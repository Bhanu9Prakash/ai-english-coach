/**
 * Review Scheduler.
 *
 * SM-2 with three deliberate modifications:
 *  1. Production items carry a longer interval multiplier — they are harder to
 *     earn, so they are kept longer.
 *  2. Grammar items are scheduled by *persistence*, not lapse count: an error
 *     spread over three weeks comes back sooner than one made twice yesterday.
 *  3. Spontaneous use in the wild grants an immediate interval bonus. If the
 *     learner is already using a word unprompted, drilling it is wasted time.
 */
import { uid } from '@/lib/id'
import type { ISOTime, ReviewItem, ReviewSchedule, ReviewItemType } from '@/types/model'

export type Grade = 0 | 1 | 2 | 3 | 4 | 5

export function newSchedule(now: ISOTime = new Date().toISOString()): ReviewSchedule {
  return {
    dueAt: now,
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    lapses: 0,
    lastReviewedAt: null,
    lastGrade: null,
  }
}

const PRODUCTION_MULTIPLIER = 1.3

export function schedule(
  s: ReviewSchedule,
  grade: Grade,
  opts: { production?: boolean; now?: Date } = {},
): ReviewSchedule {
  const now = opts.now ?? new Date()
  const production = opts.production ?? false
  let { easeFactor, intervalDays, repetitions, lapses } = s

  if (grade < 3) {
    // Failed. Back tomorrow, and the ease drops.
    repetitions = 0
    lapses += 1
    intervalDays = 1
    easeFactor = Math.max(1.3, easeFactor - 0.2)
  } else {
    repetitions += 1
    easeFactor = Math.max(
      1.3,
      easeFactor + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)),
    )
    if (repetitions === 1) intervalDays = 1
    else if (repetitions === 2) intervalDays = 6
    else intervalDays = Math.round(intervalDays * easeFactor)
    if (production) intervalDays = Math.round(intervalDays * PRODUCTION_MULTIPLIER)
  }

  const due = new Date(now)
  due.setDate(due.getDate() + Math.max(intervalDays, 1))
  due.setHours(4, 0, 0, 0)

  return {
    dueAt: due.toISOString(),
    intervalDays,
    easeFactor: Math.round(easeFactor * 100) / 100,
    repetitions,
    lapses,
    lastReviewedAt: now.toISOString(),
    lastGrade: grade,
  }
}

/** Used the word unprompted in the wild — push the review out. */
export function rewardSpontaneousUse(s: ReviewSchedule, now = new Date()): ReviewSchedule {
  const interval = Math.max(s.intervalDays * 2, 10)
  const due = new Date(now)
  due.setDate(due.getDate() + interval)
  return { ...s, intervalDays: interval, dueAt: due.toISOString(), easeFactor: Math.min(3.0, s.easeFactor + 0.15) }
}

export function isDue(item: ReviewItem, now = new Date()): boolean {
  return new Date(item.schedule.dueAt).getTime() <= now.getTime()
}

export function dueItems(items: ReviewItem[], now = new Date()): ReviewItem[] {
  return items
    .filter((i) => isDue(i, now))
    .sort((a, b) => {
      // Most overdue first, but production items break ties — they matter more.
      const overdue =
        new Date(a.schedule.dueAt).getTime() - new Date(b.schedule.dueAt).getTime()
      if (Math.abs(overdue) > 3600_000) return overdue
      return (b.productionPrompt ? 1 : 0) - (a.productionPrompt ? 1 : 0)
    })
}

export function overdueDays(item: ReviewItem, now = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(item.schedule.dueAt).getTime()) / 86400000))
}

export function createReviewItem(args: {
  type: ReviewItemType
  refId: string
  front: string
  back: string
  productionPrompt: string
  now?: ISOTime
}): ReviewItem {
  const now = args.now ?? new Date().toISOString()
  return {
    id: uid('rev'),
    type: args.type,
    refId: args.refId,
    front: args.front,
    back: args.back,
    productionPrompt: args.productionPrompt,
    schedule: newSchedule(now),
    createdAt: now,
  }
}

/** Memory strength as a 0–1 value, for the UI. Decays after the due date. */
export function memoryStrength(item: ReviewItem, now = new Date()): number {
  const { intervalDays, repetitions, lastReviewedAt } = item.schedule
  if (!lastReviewedAt) return 0.05
  const elapsed = (now.getTime() - new Date(lastReviewedAt).getTime()) / 86400000
  const halfLife = Math.max(intervalDays, 1)
  const retention = Math.pow(0.5, elapsed / (halfLife * 1.6))
  const depth = Math.min(repetitions / 6, 1)
  return Math.max(0.02, Math.min(1, retention * 0.65 + depth * 0.35))
}
