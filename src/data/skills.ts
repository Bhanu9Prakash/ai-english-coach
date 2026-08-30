import type { CEFR, SkillGroup, SkillId, SkillMeta } from '@/types/model'

/**
 * The 22 dimensions. Each carries a blurb because a learner should never have
 * to guess what "verbal precision" means on their own profile.
 */
export const SKILLS: SkillMeta[] = [
  { id: 'grammar', label: 'Grammar', group: 'mechanics', blurb: 'Accuracy of tense, articles, agreement and prepositions in what you produce.' },
  { id: 'sentenceConstruction', label: 'Sentence Construction', group: 'mechanics', blurb: 'How well you build a sentence that carries the whole idea.' },
  { id: 'sentenceVariety', label: 'Sentence Variety', group: 'mechanics', blurb: 'Whether your sentences vary in length and shape, or all follow one pattern.' },
  { id: 'registerAndTone', label: 'Register & Tone', group: 'mechanics', blurb: 'Matching your language to the situation — casual, professional, diplomatic.' },

  { id: 'activeVocabulary', label: 'Active Vocabulary', group: 'vocabulary', blurb: 'The words you actually produce, not the ones you recognise.' },
  { id: 'vocabularyRange', label: 'Vocabulary Range', group: 'vocabulary', blurb: 'How far beyond high-frequency English your production reaches.' },
  { id: 'vocabularyRecognition', label: 'Vocabulary Recognition', group: 'vocabulary', blurb: 'Words you understand when you read or hear them.' },
  { id: 'verbalPrecision', label: 'Verbal Precision', group: 'vocabulary', blurb: 'Choosing the exact word instead of a vague one that nearly fits.' },

  { id: 'speakingFluency', label: 'Speaking Fluency', group: 'speaking', blurb: 'Speaking at a natural pace without stalling to search for words.' },
  { id: 'pronunciation', label: 'Pronunciation', group: 'speaking', blurb: 'How easily a listener understands you. Accent is not a fault.' },
  { id: 'confidence', label: 'Confidence', group: 'speaking', blurb: 'Committing to what you say instead of hedging and restarting.' },

  { id: 'clarity', label: 'Clarity', group: 'message', blurb: 'Whether the listener gets your point the first time.' },
  { id: 'concision', label: 'Concision', group: 'message', blurb: 'Saying it in as many words as it needs and no more.' },
  { id: 'coherence', label: 'Coherence', group: 'message', blurb: 'Holding a long explanation together so it doesn\'t drift.' },
  { id: 'naturalness', label: 'Naturalness', group: 'message', blurb: 'Sounding like a speaker rather than a translation.' },
  { id: 'communicationComplexity', label: 'Communication Complexity', group: 'message', blurb: 'The sophistication of ideas you can express without losing control.' },

  { id: 'writing', label: 'Writing', group: 'applied', blurb: 'Structure, punctuation and clarity in written English.' },
  { id: 'listening', label: 'Listening Comprehension', group: 'applied', blurb: 'Following natural-speed English, including implication.' },
  { id: 'professionalCommunication', label: 'Professional Communication', group: 'applied', blurb: 'Updates, disagreement, feedback and negotiation at work.' },
  { id: 'conversationalCommunication', label: 'Conversational Communication', group: 'applied', blurb: 'Everyday exchanges — small talk, plans, opinions.' },
  { id: 'argumentation', label: 'Argumentation', group: 'applied', blurb: 'Making a case, backing it, and handling a counterpoint.' },
  { id: 'storytelling', label: 'Storytelling', group: 'applied', blurb: 'Telling an experience so people stay with it.' },
]

export const SKILL_BY_ID: Record<SkillId, SkillMeta> = Object.fromEntries(
  SKILLS.map((s) => [s.id, s]),
) as Record<SkillId, SkillMeta>

export const GROUP_LABEL: Record<SkillGroup, string> = {
  mechanics: 'Language mechanics',
  vocabulary: 'Vocabulary',
  speaking: 'Speaking',
  message: 'Message quality',
  applied: 'Applied communication',
}

export const GROUP_ORDER: SkillGroup[] = ['mechanics', 'vocabulary', 'speaking', 'message', 'applied']

const CEFR_BANDS: { max: number; level: CEFR }[] = [
  { max: 24, level: 'A1' },
  { max: 39, level: 'A2' },
  { max: 55, level: 'B1' },
  { max: 71, level: 'B2' },
  { max: 87, level: 'C1' },
  { max: 100, level: 'C2' },
]

/** CEFR is one reference point, derived from the continuous score — never the store. */
export function toCEFR(value: number): CEFR {
  return CEFR_BANDS.find((b) => value <= b.max)?.level ?? 'C2'
}

export function cefrRangeLabel(level: CEFR): string {
  return {
    A1: 'Beginner', A2: 'Elementary', B1: 'Intermediate',
    B2: 'Upper intermediate', C1: 'Advanced', C2: 'Proficient',
  }[level]
}
