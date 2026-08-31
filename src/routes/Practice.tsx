import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Layers,
  MessagesSquare,
  Mic,
  PenLine,
  RotateCcw,
  Target,
  Wand2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Tabs } from '@/components/ui/Tabs'
import { Page } from '@/components/domain/AppShell'
import { FRAMEWORKS } from '@/data/frameworks'
import { prioritiseErrors, errorSummary } from '@/engines/errorMemory'
import { SKILL_BY_ID } from '@/data/skills'
import { useStore } from '@/store/useStore'
import { uid } from '@/lib/id'
import type { PracticeActivity, SkillId } from '@/types/model'

type Family = 'all' | 'speaking' | 'vocabulary' | 'grammar' | 'writing' | 'thinking'

interface Recipe {
  id: string
  family: Exclude<Family, 'all'>
  title: string
  body: string
  icon: typeof Target
  skills: SkillId[]
  build: (ctx: { errorSentence?: string; framework?: string }) => Omit<PracticeActivity, 'id' | 'status'>
}

/**
 * The library exists for the learner who would rather choose than be guided.
 * Today's stream is still the recommended path — this is the manual override.
 */
const RECIPES: Recipe[] = [
  {
    id: 'r-speak-60', family: 'speaking', title: 'Speak for 60 seconds', icon: Mic,
    body: 'A spontaneous monologue on a prompt you have not seen. Measures pace, fillers, and whether you can develop one idea.',
    skills: ['speakingFluency', 'coherence', 'confidence'],
    build: () => ({
      kind: 'speaking-challenge', format: 'speak', title: 'Speak for 60 seconds',
      rationale: 'Timed production under mild pressure is what shortens the gap between thinking and saying.',
      estimatedMinutes: 3, skillIds: ['speakingFluency', 'coherence', 'confidence'], difficulty: 3,
      payload: { prompt: 'Explain something you changed your mind about recently, and what changed it.', seconds: 60 },
    }),
  },
  {
    id: 'r-speak-120', family: 'speaking', title: 'Two-minute explanation', icon: Mic,
    body: 'Sustaining a long explanation without losing structure. Harder than it sounds, and the clearest test of coherence.',
    skills: ['coherence', 'communicationComplexity', 'speakingFluency'],
    build: () => ({
      kind: 'speaking-challenge', format: 'speak', title: 'Two-minute explanation',
      rationale: 'Long-form speaking is where structure breaks down first — which makes it the fastest place to improve it.',
      estimatedMinutes: 4, skillIds: ['coherence', 'communicationComplexity'], difficulty: 4,
      payload: { prompt: 'Explain how something in your field actually works, to someone with no background in it.', seconds: 120 },
    }),
  },
  {
    id: 'r-simple', family: 'speaking', title: 'Explain it simply', icon: MessagesSquare,
    body: 'Take something technical and explain it with no jargon. The hardest kind of clarity.',
    skills: ['clarity', 'communicationComplexity'],
    build: () => ({
      kind: 'speaking-challenge', format: 'speak', title: 'Explain it simply',
      rationale: 'Simplifying without dumbing down is the single most respected communication skill at work.',
      estimatedMinutes: 3, skillIds: ['clarity', 'communicationComplexity'], difficulty: 4,
      payload: { prompt: 'Explain the most technical part of your work to a smart twelve-year-old.', seconds: 90 },
    }),
  },
  {
    id: 'r-grammar', family: 'grammar', title: 'Fix your recurring mistake', icon: RotateCcw,
    body: 'Built from a sentence you actually wrote, not a textbook example.',
    skills: ['grammar'],
    build: ({ errorSentence }) => ({
      kind: 'grammar-fix', format: 'rewrite', title: 'Fix your recurring mistake',
      rationale: 'Grammar sticks when it is your own sentence being repaired.',
      estimatedMinutes: 2, skillIds: ['grammar'], difficulty: 3,
      payload: {
        prompt: 'Rewrite this the way it should sound.',
        source: errorSentence ?? 'Yesterday I didn\'t went to the review because I was having some other works.',
      },
    }),
  },
  {
    id: 'r-expand', family: 'grammar', title: 'Sentence expansion', icon: Target,
    body: 'Take a flat sentence and build it into one that carries reason, comparison and consequence — without losing clarity.',
    skills: ['sentenceVariety', 'sentenceConstruction'],
    build: () => ({
      kind: 'sentence-expansion', format: 'expand', title: 'Sentence expansion',
      rationale: 'More range per sentence, without more fog.',
      estimatedMinutes: 3, skillIds: ['sentenceVariety', 'sentenceConstruction'], difficulty: 3,
      payload: { prompt: 'Rebuild this idea at each level, keeping it clear.', source: 'The meeting was bad.' },
    }),
  },
  {
    id: 'r-vocab', family: 'vocabulary', title: 'Precision upgrades', icon: BookOpen,
    body: 'Contextual choices between words that look interchangeable and are not.',
    skills: ['verbalPrecision', 'vocabularyRange'],
    build: () => ({
      kind: 'collocation', format: 'contextual-choice', title: 'Precision upgrades',
      rationale: 'Nuance between near-synonyms is where precise English is actually won.',
      estimatedMinutes: 3, skillIds: ['verbalPrecision', 'vocabularyRange'], difficulty: 3,
      payload: { prompt: 'Choose the word that fits the context.', vocabularyIds: ['v-significant', 'v-marginal', 'v-substantial'] },
    }),
  },
  {
    id: 'r-activate', family: 'vocabulary', title: 'Activate words you know', icon: Layers,
    body: 'Produce sentences using words currently sitting passive in your vocabulary.',
    skills: ['activeVocabulary'],
    build: () => ({
      kind: 'vocabulary-activation', format: 'write', title: 'Activate words you know',
      rationale: 'You already understand these. Producing them is the only step left.',
      estimatedMinutes: 3, skillIds: ['activeVocabulary'], difficulty: 3,
      payload: {
        prompt: 'Write one sentence about your own work using each word naturally.',
        requiredWords: ['constraint', 'mitigate', 'nevertheless'],
        vocabularyIds: ['v-constraint', 'v-mitigate', 'v-nevertheless'],
      },
    }),
  },
  {
    id: 'r-write', family: 'writing', title: 'Rewrite a message', icon: PenLine,
    body: 'A stiff, over-formal message rebuilt so it sounds like a person who knows what they are doing.',
    skills: ['writing', 'professionalCommunication', 'registerAndTone'],
    build: () => ({
      kind: 'writing', format: 'write', title: 'Rewrite a message',
      rationale: 'Short professional writing is where register mistakes cost the most.',
      estimatedMinutes: 4, skillIds: ['writing', 'professionalCommunication'], difficulty: 3,
      payload: {
        prompt: 'Rewrite this so it is clear, warm and professional.',
        source: 'Hi, As discussed kindly do the needful regarding the deployment issue and revert back at the earliest. There is some delay from our side due to some other works. Thanks and regards.',
      },
    }),
  },
  {
    id: 'r-disagree', family: 'writing', title: 'Disagree politely', icon: MessagesSquare,
    body: 'Push back on a decision without damaging the relationship. The highest-leverage professional skill there is.',
    skills: ['professionalCommunication', 'registerAndTone', 'argumentation'],
    build: () => ({
      kind: 'writing', format: 'write', title: 'Disagree politely',
      rationale: 'Diplomatic disagreement changes how senior people read you.',
      estimatedMinutes: 4, skillIds: ['professionalCommunication', 'registerAndTone'], difficulty: 4,
      payload: {
        prompt: 'Your manager wants to ship on Friday. You think it needs another week. Write your reply — concede what is fair, then hold your position.',
        requiredWords: ['appreciate'],
      },
    }),
  },
  {
    id: 'r-structure', family: 'thinking', title: 'Structure an answer', icon: Target,
    body: 'Frameworks for organising a thought before you open your mouth. Most "I could not explain it" moments are structure problems, not language problems.',
    skills: ['coherence', 'clarity', 'argumentation'],
    build: ({ framework }) => ({
      kind: 'thought-structure', format: 'structure', title: 'Structure an answer',
      rationale: 'Structure first — the words get easier once you know the shape.',
      estimatedMinutes: 4, skillIds: ['coherence', 'clarity', 'argumentation'], difficulty: 3,
      payload: {
        prompt: FRAMEWORKS.find((f) => f.id === framework)?.example.prompt ?? FRAMEWORKS[0].example.prompt,
        framework: framework ?? 'cre',
      },
    }),
  },
  {
    id: 'r-story', family: 'thinking', title: 'Tell the story', icon: MessagesSquare,
    body: 'Build tension, keep it moving, land a point. The interview skill nobody practises deliberately.',
    skills: ['storytelling', 'coherence'],
    build: () => ({
      kind: 'thought-structure', format: 'structure', title: 'Tell the story',
      rationale: 'Interviews are won by people who can shape an experience into a story.',
      estimatedMinutes: 4, skillIds: ['storytelling', 'coherence'], difficulty: 4,
      payload: { prompt: 'Tell me about the hardest thing you have worked on.', framework: 'car' },
    }),
  },
  {
    id: 'r-shadow', family: 'speaking', title: 'Shadow difficult sounds', icon: Mic,
    body: 'Listen, then say it back. The goal is intelligibility, never changing your accent.',
    skills: ['pronunciation'],
    build: () => ({
      kind: 'pronunciation', format: 'shadow', title: 'Shadow difficult sounds',
      rationale: 'Targeted at the sounds that actually affect whether people follow you.',
      estimatedMinutes: 3, skillIds: ['pronunciation'], difficulty: 3,
      payload: { prompt: 'Listen, then say it back at the same pace.', requiredWords: ['available', 'thoroughly', 'significant', 'particularly'] },
    }),
  },
]

const FAMILY_LABEL: Record<Family, string> = {
  all: 'All',
  speaking: 'Speaking',
  vocabulary: 'Vocabulary',
  grammar: 'Grammar',
  writing: 'Writing',
  thinking: 'Thinking',
}

export default function Practice() {
  const navigate = useNavigate()
  const data = useStore((s) => s.data)
  const [family, setFamily] = useState<Family>('all')

  const topError = useMemo(() => prioritiseErrors(data.errors)[0], [data.errors])
  const shown = family === 'all' ? RECIPES : RECIPES.filter((r) => r.family === family)

  const runOne = (recipe: Recipe) => {
    const activity = recipe.build({
      errorSentence: topError?.occurrences[topError.occurrences.length - 1]?.sentence,
      framework: FRAMEWORKS[data.sessions.length % FRAMEWORKS.length].id,
    })
    // A single-exercise session, so it lands in history like any other practice.
    const session = useStore.getState().startSession(5)
    useStore.setState((s) => ({
      data: {
        ...s.data,
        sessions: s.data.sessions.map((x) =>
          x.id === session.id ? { ...x, activities: [{ ...activity, id: uid('act'), status: 'pending' as const }] } : x,
        ),
      },
    }))
    navigate(`/session/${session.id}`)
  }

  return (
    <Page
      title="Practice"
      description="The full library, if you would rather pick than be guided. Today's stream is still the higher-value path — it knows what you last got wrong."
      action={<Button variant="secondary" asChildTo="/today">See today's plan</Button>}
    >
      {topError && (
        <Card tone="accent" className="p-5 mb-7">
          <div className="flex items-start gap-3">
            <span className="grid place-items-center size-9 shrink-0 rounded-[var(--radius-xs)] bg-[var(--surface)] text-[var(--primary)]">
              <RotateCcw size={17} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-1">Your most persistent pattern</p>
              <h2 className="text-title-3 text-ink">{topError.label}</h2>
              <p className="text-body text-ink-2 mt-1 text-pretty">
                {errorSummary(topError)} {topError.explanation}
              </p>
              {topError.occurrences.length > 0 && (
                <p className="text-caption text-ink-3 mt-2 italic learner-text">
                  “{topError.occurrences[topError.occurrences.length - 1].sentence}”
                </p>
              )}
              <Button className="mt-4" onClick={() => runOne(RECIPES.find((r) => r.id === 'r-grammar')!)}>
                Work on this now
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Tabs
        className="mb-5"
        tabs={(Object.keys(FAMILY_LABEL) as Family[]).map((f) => ({
          id: f,
          label: FAMILY_LABEL[f],
          count: f === 'all' ? RECIPES.length : RECIPES.filter((r) => r.family === f).length,
        }))}
        value={family}
        onChange={setFamily}
      />

      <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 list-none p-0 m-0">
        {shown.map((r) => (
          <li key={r.id}>
            <Card className="p-5 h-full flex flex-col">
              <span className="grid place-items-center size-9 rounded-[var(--radius-xs)] bg-[var(--surface-2)] text-ink-2 mb-3.5">
                <r.icon size={17} strokeWidth={1.75} />
              </span>
              <h2 className="text-title-3 text-ink">{r.title}</h2>
              <p className="text-body text-ink-2 mt-1.5 flex-1 text-pretty">{r.body}</p>
              <div className="flex flex-wrap gap-1.5 mt-3.5">
                {r.skills.slice(0, 2).map((s) => (
                  <Chip key={s} size="sm">{SKILL_BY_ID[s].label}</Chip>
                ))}
              </div>
              <Button variant="secondary" className="mt-4" onClick={() => runOne(r)}>
                Start
              </Button>
            </Card>
          </li>
        ))}
      </ul>

      <section className="mt-10">
        <h2 className="text-title-2 text-ink mb-1">Thought-structuring frameworks</h2>
        <p className="text-body text-ink-2 mb-5 max-w-[62ch] text-pretty">
          Not language — shape. Learn these and your explanations stop wandering, in any language.
        </p>
        <ul className="grid gap-2.5 sm:grid-cols-2 list-none p-0 m-0">
          {FRAMEWORKS.map((f) => (
            <li key={f.id}>
              <Card className="p-5 h-full">
                <h3 className="text-title-3 text-ink">{f.name}</h3>
                <p className="text-caption text-ink-2 mt-1">{f.bestFor}</p>
                <ol className="mt-3 space-y-1.5 list-none p-0 m-0">
                  {f.steps.map((s, i) => (
                    <li key={s.label} className="flex gap-2.5 text-caption">
                      <span className="text-ink-3 tabular shrink-0">{i + 1}</span>
                      <span>
                        <strong className="font-medium text-ink">{s.label}</strong>
                        <span className="text-ink-2"> — {s.hint}</span>
                      </span>
                    </li>
                  ))}
                </ol>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-3 -ml-2"
                  onClick={() =>
                    runOne({
                      ...RECIPES.find((r) => r.id === 'r-structure')!,
                      build: (c) => RECIPES.find((r) => r.id === 'r-structure')!.build({ ...c, framework: f.id }),
                    })
                  }
                >
                  Practise this shape
                </Button>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-title-2 text-ink mb-4">Or open a dedicated surface</h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Card className="p-5">
            <span className="grid place-items-center size-9 rounded-[var(--radius-xs)] bg-[var(--surface-accent)] text-[var(--primary)] mb-3.5">
              <Wand2 size={17} strokeWidth={1.75} />
            </span>
            <h3 className="text-title-3 text-ink">Say It Better</h3>
            <p className="text-body text-ink-2 mt-1.5 text-pretty">
              Bring anything — a message, a sentence that came out wrong — and get it back three ways.
            </p>
            <Button variant="secondary" className="mt-4" asChildTo="/say-it-better">Open</Button>
          </Card>
          <Card className="p-5">
            <span className="grid place-items-center size-9 rounded-[var(--radius-xs)] bg-[var(--surface-accent)] text-[var(--primary)] mb-3.5">
              <MessagesSquare size={17} strokeWidth={1.75} />
            </span>
            <h3 className="text-title-3 text-ink">Coach conversation</h3>
            <p className="text-body text-ink-2 mt-1.5 text-pretty">
              A full scenario with silent tracking and feedback at the end.
            </p>
            <Button variant="secondary" className="mt-4" asChildTo="/coach">Open</Button>
          </Card>
        </div>
      </section>
    </Page>
  )
}
