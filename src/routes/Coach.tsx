import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { Keyboard, Mic, Sparkles, Clock } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Tabs } from '@/components/ui/Tabs'
import { EmptyState } from '@/components/ui/EmptyState'
import { Page } from '@/components/domain/AppShell'
import { LumiSays } from '@/components/domain/Lumi'
import { CATEGORY_BLURB, CATEGORY_LABEL, SCENARIOS } from '@/data/scenarios'
import { generateScenario, pickScenario, targetDifficulty } from '@/engines/scenario'
import { newConversation } from '@/engines/conversation'
import { formatRelative } from '@/lib/date'
import { cn } from '@/components/ui/cn'
import { useStore } from '@/store/useStore'
import type { Scenario, ScenarioCategory } from '@/types/model'

export default function Coach() {
  const navigate = useNavigate()
  const data = useStore((s) => s.data)
  const saveConversation = useStore((s) => s.saveConversation)

  const [tab, setTab] = useState<ScenarioCategory | 'all'>('all')
  const [mode, setMode] = useState<'voice' | 'text'>('voice')

  const recommended = useMemo(() => pickScenario(data), [data])
  const generated = useMemo(() => generateScenario(data), [data])
  const difficulty = targetDifficulty(data)

  const pool = useMemo(() => {
    const all = [...data.customScenarios, ...SCENARIOS]
    return tab === 'all' ? all : all.filter((s) => s.category === tab)
  }, [tab, data.customScenarios])

  const start = (scenario: Scenario) => {
    const convo = newConversation(scenario, mode)
    saveConversation(convo)
    navigate(`/coach/${convo.id}`)
  }

  const past = [...data.conversations].filter((c) => c.endedAt).reverse()

  return (
    <Page
      title="Coach"
      description="Real conversations with feedback held to the end. Mistakes are tracked silently while you talk — interrupting every error is the fastest way to destroy fluency."
      action={
        <div
          role="radiogroup"
          aria-label="Conversation mode"
          className="inline-flex gap-0.5 p-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)]"
        >
          {(['voice', 'text'] as const).map((m) => (
            <button
              key={m}
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                'inline-flex items-center gap-1.5 min-h-9 px-3 rounded-[var(--radius-xs)] text-label font-medium transition-colors',
                mode === m ? 'bg-[var(--surface-3)] text-ink border border-[var(--border)] shadow-sm' : 'text-ink-3 hover:text-ink-2',
              )}
            >
              {m === 'voice' ? <Mic size={15} strokeWidth={1.75} /> : <Keyboard size={15} strokeWidth={1.75} />}
              {m === 'voice' ? 'Voice' : 'Text'}
            </button>
          ))}
        </div>
      }
    >
      {recommended && (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="mb-8"
        >
          <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">Picked for you</p>
          <Card tone="accent" className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Chip tone="accent" size="sm">{CATEGORY_LABEL[recommended.category]}</Chip>
              <Chip size="sm">Difficulty {recommended.difficulty} of 5</Chip>
            </div>
            <h2 className="text-title-2 text-ink">{recommended.title}</h2>
            <p className="text-body text-ink-2 mt-2 text-pretty">{recommended.situation}</p>
            <p className="text-caption text-ink-2 mt-3 text-pretty">
              <strong className="font-medium text-ink">Your objective:</strong> {recommended.objective}
            </p>
            {recommended.rationale && (
              <p className="text-caption text-ink-3 mt-2 text-pretty">{recommended.rationale}</p>
            )}
            <Button size="lg" className="mt-5" onClick={() => start(recommended)}>
              Start this conversation
            </Button>
          </Card>
        </motion.section>
      )}

      <section className="mb-8">
        <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">Generated for your situation</p>
        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="grid place-items-center size-9 shrink-0 rounded-[var(--radius-xs)] bg-[var(--surface-accent)] text-[var(--primary)]">
              <Sparkles size={17} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-title-3 text-ink">{generated.title}</h2>
              <p className="text-body text-ink-2 mt-1.5 text-pretty">{generated.situation}</p>
              <p className="text-caption text-ink-3 mt-2 text-pretty">{generated.rationale}</p>
              {generated.targetLanguage.filter((t) => !t.startsWith('avoid:')).length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {generated.targetLanguage
                    .filter((t) => !t.startsWith('avoid:'))
                    .map((t) => (
                      <Chip key={t} size="sm" tone="accent">{t}</Chip>
                    ))}
                </div>
              )}
              <Button variant="secondary" className="mt-4" onClick={() => start(generated)}>
                Try this one
              </Button>
            </div>
          </div>
        </Card>
      </section>

      <section className="mb-8">
        <div className="flex items-baseline justify-between gap-3 flex-wrap mb-3">
          <h2 className="text-title-2 text-ink">All scenarios</h2>
          <p className="text-caption text-ink-3">
            You are at difficulty {difficulty} of 5 — harder ones stay available.
          </p>
        </div>
        <Tabs
          className="mb-4"
          tabs={[
            { id: 'all' as const, label: 'All' },
            ...(['workplace', 'everyday', 'career', 'advanced'] as ScenarioCategory[]).map((c) => ({
              id: c,
              label: CATEGORY_LABEL[c],
            })),
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab !== 'all' && (
          <p className="text-body text-ink-2 mb-4 max-w-[62ch] text-pretty">{CATEGORY_BLURB[tab]}</p>
        )}
        <ul className="grid gap-2.5 sm:grid-cols-2 list-none p-0 m-0">
          {pool.map((s) => {
            const done = data.conversations.some((c) => c.scenarioId === s.id && c.endedAt)
            const stretch = s.difficulty > difficulty + 1
            return (
              <li key={s.id} className="min-w-0">
                <button
                  onClick={() => start(s)}
                  className="w-full h-full text-left rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors duration-[var(--dur-2)] hover:bg-[var(--surface-2)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-label font-medium text-ink">{s.title}</h3>
                    <span className="flex gap-0.5 shrink-0 mt-1" aria-label={`Difficulty ${s.difficulty} of 5`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <span
                          key={i}
                          className={cn('size-1.5 rounded-full', i < s.difficulty ? 'bg-[var(--primary)]' : 'bg-[var(--surface-2)]')}
                        />
                      ))}
                    </span>
                  </div>
                  <p className="text-caption text-ink-2 mt-1.5 text-pretty line-clamp-2">{s.situation}</p>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {done && <Chip tone="good" size="sm">Done before</Chip>}
                    {stretch && <Chip tone="warn" size="sm">A stretch</Chip>}
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section>
        <h2 className="text-title-2 text-ink mb-3">Past conversations</h2>
        {past.length === 0 ? (
          <EmptyState
            icon={<Sparkles size={18} strokeWidth={1.75} />}
            title="No conversations yet"
            body="Your coach conversations will collect here with their feedback, so you can come back and redo a segment that did not go well."
          />
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 list-none p-0 m-0">
            {past.slice(0, 8).map((c) => (
              <li key={c.id} className="min-w-0">
                <button
                  onClick={() => navigate(`/coach/${c.id}/feedback`)}
                  className="w-full text-left rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 hover:bg-[var(--surface-2)] transition-colors"
                >
                  <div className="flex items-center justify-between gap-3 min-w-0">
                    <span className="text-label text-ink truncate min-w-0">{c.scenarioTitle}</span>
                    <span className="inline-flex items-center gap-1 text-caption text-ink-3 shrink-0">
                      <Clock size={12} strokeWidth={1.75} />
                      <span className="tabular">{c.minutes}m</span>
                    </span>
                  </div>
                  <p className="text-caption text-ink-3 mt-0.5">{formatRelative(c.startedAt)}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.conversations.length === 0 && (
        <div className="mt-8">
          <LumiSays size={48}>
            <p className="text-pretty">
              I will not correct you while we talk. I take notes, and at the end I give you three
              things worth changing and one moment worth doing again.
            </p>
          </LumiSays>
        </div>
      )}
    </Page>
  )
}
