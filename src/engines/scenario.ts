/**
 * Scenario Generation Engine.
 *
 * Static scenarios are the floor. This composes new ones from the learner's own
 * situation — their stated context, their goals, the grammar they keep getting
 * wrong, and the vocabulary currently in their review queue — so conversation
 * practice keeps pulling on the things they are actually working on.
 */
import { SCENARIOS } from '@/data/scenarios'
import { LEXICON_BY_ID } from '@/data/lexicon'
import { prioritiseErrors } from '@/engines/errorMemory'
import { isPassive } from '@/engines/vocabulary'
import { uid } from '@/lib/id'
import type { LucidState, Scenario, ScenarioCategory, SkillId } from '@/types/model'

/** Difficulty the learner should meet now — one step above comfortable. */
export function targetDifficulty(state: LucidState): number {
  const relevant: SkillId[] = ['professionalCommunication', 'conversationalCommunication', 'speakingFluency', 'confidence']
  const mean =
    relevant.reduce((n, id) => n + (state.skills[id]?.value ?? 55), 0) / relevant.length
  return Math.max(1, Math.min(5, Math.round(mean / 20) + 1))
}

function categoryPreference(state: LucidState): ScenarioCategory[] {
  const g = new Set(state.profile.goals)
  const order: ScenarioCategory[] = []
  if (g.has('interviews')) order.push('career')
  if (g.has('professional') || g.has('presentations')) order.push('workplace')
  if (g.has('everyday') || g.has('speak-confidently')) order.push('everyday')
  if (g.has('explain-ideas')) order.push('advanced', 'workplace')
  for (const c of ['workplace', 'everyday', 'career', 'advanced'] as ScenarioCategory[]) {
    if (!order.includes(c)) order.push(c)
  }
  return order
}

export function pickScenario(state: LucidState): Scenario | null {
  const done = new Set(state.conversations.map((c) => c.scenarioId))
  const target = targetDifficulty(state)
  const prefs = categoryPreference(state)
  const pool = [...state.customScenarios, ...SCENARIOS]

  const scored = pool
    .map((s) => {
      let score = 0
      score -= Math.abs(s.difficulty - target) * 2.2
      const prefIndex = prefs.indexOf(s.category)
      score += (prefs.length - prefIndex) * 0.9
      if (done.has(s.id)) score -= 6
      // Scenarios that exercise a weak skill are worth more.
      const weakest = s.skillIds.reduce(
        (min, id) => Math.min(min, state.skills[id]?.value ?? 60),
        100,
      )
      score += (70 - weakest) / 14
      if (s.generated) score += 1.2
      return { s, score }
    })
    .sort((a, b) => b.score - a.score)

  const pick = scored[0]?.s
  if (!pick) return null
  return { ...pick, rationale: pick.rationale ?? rationaleFor(pick, state) }
}

function rationaleFor(s: Scenario, state: LucidState): string {
  const weak = s.skillIds
    .map((id) => ({ id, v: state.skills[id]?.value ?? 60 }))
    .sort((a, b) => a.v - b.v)[0]
  const labels: Partial<Record<SkillId, string>> = {
    professionalCommunication: 'professional communication',
    conversationalCommunication: 'everyday conversation',
    speakingFluency: 'speaking fluency',
    confidence: 'confidence',
    argumentation: 'argumentation',
    storytelling: 'storytelling',
    clarity: 'clarity',
    coherence: 'holding a long explanation together',
    registerAndTone: 'tone and register',
    concision: 'concision',
    communicationComplexity: 'expressing complex ideas',
  }
  return `Picked because ${labels[weak.id] ?? 'this skill'} is your lowest score in this area, and this scenario is one step above where you are comfortable.`
}

/**
 * Compose a scenario for this learner specifically. Uses their context, their
 * top recurring error, and words sitting passive in their vocabulary.
 */
export function generateScenario(state: LucidState): Scenario {
  const difficulty = targetDifficulty(state)
  const topError = prioritiseErrors(state.errors)[0]
  const passiveWords = Object.values(state.vocabulary)
    .filter(isPassive)
    .map((m) => LEXICON_BY_ID[m.wordId])
    .filter(Boolean)
    .slice(0, 3)

  const context = state.profile.context.trim()
  const prefs = categoryPreference(state)
  const category = prefs[0]

  const templates: Record<ScenarioCategory, { title: string; situation: string; role: string; objective: string; opening: string; beats: string[]; skills: SkillId[] }> = {
    workplace: {
      title: 'A status update that gets ahead of bad news',
      situation: context
        ? `You work as ${context}. A piece of work you own is going to be late, and the person who needs it has not heard from you yet.`
        : 'A piece of work you own is going to be late, and the person who needs it has not heard from you yet.',
      role: 'A stakeholder who dislikes surprises far more than delays',
      objective: 'Lead with the news, give the real cause, propose a path, and hold your tone.',
      opening: 'Thanks for grabbing me — what did you want to run through?',
      beats: ['lead with the headline', 'give the underlying cause', 'propose a recovery', 'confirm the new commitment'],
      skills: ['professionalCommunication', 'clarity', 'confidence'],
    },
    career: {
      title: 'The interview question you keep fumbling',
      situation: context
        ? `You are interviewing for a role close to what you do now (${context}). The interviewer wants a specific story, not a summary of your CV.`
        : 'You are interviewing for a role close to what you do now. The interviewer wants a specific story, not a summary of your CV.',
      role: 'An interviewer who probes for specifics',
      objective: 'Give one story with a clear context, action and result — and own the reasoning.',
      opening: 'Walk me through something you are genuinely proud of. I want the detail.',
      beats: ['set the stakes', 'name your specific contribution', 'give a measurable result', 'say what you learned'],
      skills: ['storytelling', 'professionalCommunication', 'confidence'],
    },
    everyday: {
      title: 'Explaining your work to someone outside it',
      situation: context
        ? `Someone at a party asks what you do. You are ${context}, and they have no background in it at all.`
        : 'Someone at a party asks what you do, and they have no background in your field.',
      role: 'A friendly, genuinely curious stranger',
      objective: 'Be interesting rather than technical, and keep them in the conversation.',
      opening: 'So what is it you actually do? And be honest, I will not understand the jargon.',
      beats: ['give the one-line version', 'give a concrete example', 'ask them something back', 'keep it going'],
      skills: ['conversationalCommunication', 'clarity', 'naturalness'],
    },
    advanced: {
      title: 'Holding your position when three people disagree',
      situation: context
        ? `You made a recommendation in your role as ${context}. The room is not convinced, and they are interrupting.`
        : 'You made a recommendation and the room is not convinced. They are interrupting.',
      role: 'A sceptical senior stakeholder who interrupts',
      objective: 'Concede what is fair, hold the central claim, and close on the trade-off.',
      opening: 'I have read it. I am not convinced. Convince me — briefly.',
      beats: ['restate the claim in one sentence', 'give the strongest evidence', 'concede the fair objection', 'close on the trade-off'],
      skills: ['argumentation', 'confidence', 'coherence'],
    },
  }

  const t = templates[category]
  const target = [
    ...passiveWords.map((w) => w.collocations[0] ?? w.word),
    ...(topError ? [`avoid: ${topError.pattern}`] : []),
  ]

  const reasons: string[] = []
  if (context) reasons.push(`built around your context (${context})`)
  if (passiveWords.length) reasons.push(`uses ${passiveWords.map((w) => `"${w.word}"`).join(', ')}, which you understand but have not produced yet`)
  if (topError) reasons.push(`gives you a chance to avoid your "${topError.pattern}" habit under real pressure`)

  return {
    id: uid('scn'),
    category,
    title: t.title,
    situation: t.situation,
    role: t.role,
    objective: t.objective,
    difficulty,
    skillIds: t.skills,
    openingLine: t.opening,
    beats: t.beats,
    targetLanguage: target,
    generated: true,
    rationale: reasons.length
      ? `Generated for you — ${reasons.join('; ')}.`
      : 'Generated for your current level and goals.',
  }
}
