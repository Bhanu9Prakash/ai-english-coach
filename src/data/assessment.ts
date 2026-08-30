import type { AssessmentStageId } from '@/types/model'

/**
 * The diagnostic. Five stages, 10–20 minutes, conversational rather than
 * exam-like. Nothing here asks the learner to rate their own level — people
 * cannot do that accurately, and asking sets an anchor we then have to fight.
 */
export interface AssessmentPrompt {
  id: string
  stage: AssessmentStageId
  prompt: string
  helper?: string
  /** Speaking/writing stages. */
  minSeconds?: number
  maxSeconds?: number
  minWords?: number
  /** Reconstruction / vocabulary / situational. */
  source?: string
  options?: { id: string; text: string; correct?: boolean; note?: string }[]
  /** For production items: what a good answer contains. */
  targets?: string[]
}

export const STAGE_META: Record<AssessmentStageId, { title: string; blurb: string; minutes: number }> = {
  speaking: {
    title: 'Speaking',
    blurb: 'Speak for about a minute. There is no right answer — we are listening to how you build ideas out loud.',
    minutes: 3,
  },
  writing: {
    title: 'Writing',
    blurb: 'A short written reply. Write the way you normally would at work.',
    minutes: 4,
  },
  reconstruction: {
    title: 'Sentence repair',
    blurb: 'Three awkward sentences. Rewrite each one the way you think it should sound.',
    minutes: 4,
  },
  vocabulary: {
    title: 'Vocabulary in use',
    blurb: 'Not definitions — we are checking which words you can actually deploy.',
    minutes: 4,
  },
  situational: {
    title: 'Real situations',
    blurb: 'Two moments that need the right tone, not just the right grammar.',
    minutes: 4,
  },
}

export const ASSESSMENT_PROMPTS: AssessmentPrompt[] = [
  /* ------------------------------------------------------------- speaking -- */
  {
    id: 'a-speak-1', stage: 'speaking',
    prompt: 'Tell me about something you worked on recently that did not go to plan. What happened, and what did you do about it?',
    helper: 'Aim for about 60–90 seconds. Say it the way you would to a colleague — do not script it.',
    minSeconds: 45, maxSeconds: 120,
  },

  /* -------------------------------------------------------------- writing -- */
  {
    id: 'a-write-1', stage: 'writing',
    prompt: 'A colleague has asked you to take on an extra project. You do not have the capacity this month. Write your reply.',
    helper: 'Four or five sentences is plenty. Write it as you would actually send it.',
    minWords: 35,
  },

  /* ------------------------------------------------------- reconstruction -- */
  {
    id: 'a-recon-1', stage: 'reconstruction',
    prompt: 'Rewrite this so it sounds like natural, correct English.',
    source: 'Yesterday I didn\'t went to the review because I was having some other works.',
    targets: ["didn't go", 'work'],
  },
  {
    id: 'a-recon-2', stage: 'reconstruction',
    prompt: 'This is grammatically fine but does not sound natural. Rewrite it.',
    source: 'I am having a doubt regarding the timeline, kindly do the needful and revert back.',
    targets: ['question', 'get back to me'],
  },
  {
    id: 'a-recon-3', stage: 'reconstruction',
    prompt: 'Make this clearer and more concise without losing anything.',
    source: 'The reason why the project is delayed is because there were a lot of different things that we did not think about at the very beginning of the project.',
    targets: ['because', 'outset'],
  },

  /* ----------------------------------------------------------- vocabulary -- */
  {
    id: 'a-vocab-1', stage: 'vocabulary',
    prompt: 'Which word fits best?',
    source: 'The second optimisation only produced a ___ improvement — barely worth the effort.',
    options: [
      { id: 'a', text: 'marginal', correct: true, note: 'Small enough that it barely matters — exactly the sense here.' },
      { id: 'b', text: 'significant', note: '"Significant" means the opposite: large enough to notice.' },
      { id: 'c', text: 'considerable', note: 'Also means large.' },
      { id: 'd', text: 'critical', note: 'Means decisive, not small.' },
    ],
  },
  {
    id: 'a-vocab-2', stage: 'vocabulary',
    prompt: 'Which collocation is correct?',
    source: 'We need to ___ the risk before we ship.',
    options: [
      { id: 'a', text: 'mitigate', correct: true, note: '"Mitigate the risk" is the fixed pairing.' },
      { id: 'b', text: 'decrease', note: 'Grammatical, but not what English speakers say about risk.' },
      { id: 'c', text: 'solve', note: 'You solve a problem; you mitigate a risk.' },
      { id: 'd', text: 'repair', note: 'Used for objects, not risks.' },
    ],
  },
  {
    id: 'a-vocab-3', stage: 'vocabulary',
    prompt: 'Rewrite this sentence using a more precise word instead of the vague one.',
    source: 'The new onboarding flow made a very big difference to how many people finish signup.',
    helper: 'One sentence. Keep the meaning; sharpen the word.',
    targets: ['substantial', 'significant', 'considerable', 'marked', 'dramatic'],
  },
  {
    id: 'a-vocab-4', stage: 'vocabulary',
    prompt: 'Use "nevertheless" in a sentence about your own work.',
    helper: 'This checks production, not recognition — a sentence you would actually say.',
    targets: ['nevertheless'],
  },

  /* ---------------------------------------------------------- situational -- */
  {
    id: 'a-sit-1', stage: 'situational',
    prompt: 'A colleague proposes an approach you think is wrong. You respect them and you want to keep the relationship. What do you say?',
    helper: 'Two or three sentences, as you would actually say them.',
    targets: ['appreciate', 'push back', 'trade-off', 'concern', 'fair'],
  },
  {
    id: 'a-sit-2', stage: 'situational',
    prompt: 'You are 20 minutes into a meeting and you have not understood the last two points. What do you say?',
    helper: 'The goal is to ask without losing credibility.',
    targets: ['clarify', 'walk me through', 'follow', 'elaborate'],
  },
]

export const STAGE_ORDER: AssessmentStageId[] = [
  'speaking', 'writing', 'reconstruction', 'vocabulary', 'situational',
]

export function promptsForStage(stage: AssessmentStageId): AssessmentPrompt[] {
  return ASSESSMENT_PROMPTS.filter((p) => p.stage === stage)
}
