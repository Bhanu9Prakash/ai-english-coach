import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Clock, MessagesSquare, Play, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { Sheet } from '@/components/ui/Sheet'
import { Tabs } from '@/components/ui/Tabs'
import { Page } from '@/components/domain/AppShell'
import { PracticeCalendar } from '@/components/charts'
import { speakingComparison } from '@/engines/progress'
import { getAudio } from '@/lib/audioStore'
import { formatDate, formatDuration, formatMinutes, formatRelative } from '@/lib/date'
import { useStore } from '@/store/useStore'
import type { PracticeSession, SpeakingSample } from '@/types/model'

export default function History() {
  const navigate = useNavigate()
  const data = useStore((s) => s.data)
  const [tab, setTab] = useState<'sessions' | 'conversations' | 'speaking'>('sessions')
  const [open, setOpen] = useState<PracticeSession | null>(null)

  const sessions = useMemo(
    () => [...data.sessions].filter((s) => s.completedAt).reverse(),
    [data.sessions],
  )
  const conversations = useMemo(
    () => [...data.conversations].filter((c) => c.endedAt).reverse(),
    [data.conversations],
  )
  const samples = useMemo(
    () => [...data.speakingSamples].sort((a, b) => b.at.localeCompare(a.at)),
    [data.speakingSamples],
  )
  const comparison = useMemo(() => speakingComparison(data), [data])

  return (
    <Page
      title="Practice history"
      description="Everything you have completed, kept permanently. Past skill states are never overwritten — that is what makes the comparisons below possible."
      action={<Button variant="secondary" onClick={() => navigate('/progress')}>Back to progress</Button>}
    >
      <Card className="p-5 mb-7">
        <h2 className="text-title-3 text-ink mb-1">Practice calendar</h2>
        <p className="text-caption text-ink-2 mb-4">
          {data.streak.totalDays} days practised · current streak {data.streak.current} · longest {data.streak.longest}
        </p>
        <PracticeCalendar goals={data.dailyGoals} weeks={16} />
      </Card>

      {comparison && (
        <Card tone="accent" className="p-5 sm:p-6 mb-7">
          <p className="text-overline uppercase tracking-[0.08em] text-[var(--primary-soft-ink)] opacity-80 mb-1.5">
            Same prompt, {comparison.days} days apart
          </p>
          <h2 className="text-title-2 text-ink mb-4 text-balance">Then and now</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <SampleCard sample={comparison.first} label="At your diagnostic" />
            <SampleCard sample={comparison.latest} label="Most recently" highlight />
          </div>
          <p className="text-body text-ink-2 mt-4 text-pretty">
            Read them one after the other. The second one carries subordinate clauses, a measurable
            result, and a reflection — the first one carries the same idea with none of those.
          </p>
        </Card>
      )}

      <Tabs
        className="mb-5"
        tabs={[
          { id: 'sessions' as const, label: 'Sessions', count: sessions.length },
          { id: 'conversations' as const, label: 'Conversations', count: conversations.length },
          { id: 'speaking' as const, label: 'Speaking samples', count: samples.length },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'sessions' &&
        (sessions.length === 0 ? (
          <EmptyState
            icon={<CalendarDays size={18} strokeWidth={1.75} />}
            title="No sessions yet"
            body="Complete your first practice session to begin building your progress history."
            action={<Button onClick={() => navigate('/today')}>Start today's practice</Button>}
          />
        ) : (
          <ul className="space-y-2 list-none p-0 m-0">
            {sessions.map((s) => (
              <li key={s.id}>
                <button onClick={() => setOpen(s)} className="w-full text-left">
                  <Card interactive className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-label font-medium text-ink">
                          {formatDate(s.startedAt, { weekday: 'short', month: 'short', day: 'numeric' })}
                        </p>
                        <p className="text-caption text-ink-2 mt-0.5 text-pretty">{s.summary?.headline}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 text-caption text-ink-3">
                        <span className="inline-flex items-center gap-1 tabular">
                          <Clock size={12} strokeWidth={1.75} />
                          {formatMinutes(s.summary?.minutes ?? 0)}
                        </span>
                        <span className="tabular">+{s.xpEarned} XP</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {s.summary && s.summary.retries > 0 && (
                        <Chip tone="good" size="sm">{s.summary.retries} retried</Chip>
                      )}
                      {s.summary && <Chip size="sm">{s.summary.accuracy}% accurate</Chip>}
                      {s.summary?.wordsActivated.map((w) => (
                        <Chip key={w} tone="accent" size="sm">{w} activated</Chip>
                      ))}
                    </div>
                  </Card>
                </button>
              </li>
            ))}
          </ul>
        ))}

      {tab === 'conversations' &&
        (conversations.length === 0 ? (
          <EmptyState
            icon={<MessagesSquare size={18} strokeWidth={1.75} />}
            title="No conversations yet"
            body="Coach conversations appear here with their feedback, so you can revisit a moment that did not go well and redo it."
            action={<Button onClick={() => navigate('/coach')}>Talk to your coach</Button>}
          />
        ) : (
          <ul className="space-y-2 list-none p-0 m-0">
            {conversations.map((c) => (
              <li key={c.id}>
                <button onClick={() => navigate(`/coach/${c.id}/feedback`)} className="w-full text-left">
                  <Card interactive className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-label font-medium text-ink">{c.scenarioTitle}</p>
                        <p className="text-caption text-ink-3 mt-0.5">
                          {formatRelative(c.startedAt)} · {c.mode === 'voice' ? 'Spoken' : 'Typed'}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-caption text-ink-3 tabular shrink-0">
                        <Clock size={12} strokeWidth={1.75} />
                        {c.minutes}m
                      </span>
                    </div>
                  </Card>
                </button>
              </li>
            ))}
          </ul>
        ))}

      {tab === 'speaking' &&
        (samples.length === 0 ? (
          <EmptyState
            icon={<Sparkles size={18} strokeWidth={1.75} />}
            title="No speaking samples yet"
            body="Every speaking challenge is kept, transcript and all. Once you have two on the same prompt, you can hear exactly how much has changed."
            action={<Button onClick={() => navigate('/practice')}>Try a speaking challenge</Button>}
          />
        ) : (
          <ul className="grid gap-2.5 sm:grid-cols-2 list-none p-0 m-0">
            {samples.map((s) => (
              <li key={s.id}>
                <SampleCard sample={s} label={s.isBaseline ? 'Diagnostic baseline' : formatRelative(s.at)} />
              </li>
            ))}
          </ul>
        ))}

      <SessionSheet session={open} onClose={() => setOpen(null)} />
    </Page>
  )
}

function SampleCard({
  sample,
  label,
  highlight,
}: {
  sample: SpeakingSample
  label: string
  highlight?: boolean
}) {
  const [playing, setPlaying] = useState(false)
  const [noAudio, setNoAudio] = useState(false)

  const play = async () => {
    if (!sample.audioKey) return setNoAudio(true)
    const blob = await getAudio(sample.audioKey)
    if (!blob) return setNoAudio(true)
    const audio = new Audio(URL.createObjectURL(blob))
    setPlaying(true)
    audio.onended = () => setPlaying(false)
    void audio.play()
  }

  return (
    <Card className={highlight ? 'p-4 ring-1 ring-[var(--border-accent)]' : 'p-4'}>
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <p className="text-caption text-ink-3">{label}</p>
        <span className="text-caption text-ink-3 tabular shrink-0">{formatDuration(sample.durationMs)}</span>
      </div>
      <p className="text-body text-ink learner-text line-clamp-5">{sample.transcript}</p>
      <dl className="grid grid-cols-3 gap-2 mt-3.5 m-0">
        <Metric label="Words/min" value={sample.metrics.wordsPerMinute} />
        <Metric label="Fillers" value={sample.metrics.fillerCount} />
        <Metric label="Diversity" value={Math.round(sample.metrics.vocabularyDiversity)} />
      </dl>
      <div className="flex items-center gap-2 mt-3">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2"
          onClick={play}
          icon={<Play size={14} strokeWidth={2} fill="currentColor" />}
        >
          {playing ? 'Playing…' : 'Play recording'}
        </Button>
        {noAudio && (
          <span className="text-caption text-ink-3">
            No audio stored — the transcript and every measurement are kept regardless.
          </span>
        )}
      </div>
    </Card>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-caption text-ink-3">{label}</dt>
      <dd className="text-label font-medium text-ink m-0 tabular">{value}</dd>
    </div>
  )
}

function SessionSheet({ session, onClose }: { session: PracticeSession | null; onClose: () => void }) {
  if (!session?.summary) return null
  const s = session.summary
  return (
    <Sheet
      open={Boolean(session)}
      onClose={onClose}
      title={formatDate(session.startedAt, { weekday: 'long', month: 'long', day: 'numeric' })}
      description={s.headline}
      size="lg"
    >
      <div className="space-y-6">
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 m-0">
          {[
            ['Activities', s.activitiesCompleted],
            ['Minutes', s.minutes],
            ['Accuracy', `${s.accuracy}%`],
            ['Retries', s.retries],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-3.5 py-3">
              <dt className="text-caption text-ink-3">{label}</dt>
              <dd className="text-title-3 font-semibold text-ink m-0 mt-0.5 tabular">{value}</dd>
            </div>
          ))}
        </dl>

        <section>
          <h3 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2.5">What you did</h3>
          <ul className="space-y-1.5 list-none p-0 m-0">
            {session.activities.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3">
                <span className="text-label text-ink">{a.title}</span>
                <Chip size="sm" tone={a.status === 'complete' ? 'good' : 'neutral'}>
                  {a.status === 'complete' ? 'Done' : 'Skipped'}
                </Chip>
              </li>
            ))}
          </ul>
        </section>

        {s.wordsPractised.length > 0 && (
          <section>
            <h3 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2.5">Words practised</h3>
            <div className="flex flex-wrap gap-1.5">
              {s.wordsPractised.map((w) => (
                <Chip key={w} size="sm">{w}</Chip>
              ))}
            </div>
          </section>
        )}

        {session.attempts.length > 0 && (
          <section>
            <h3 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2.5">Your answers</h3>
            <ul className="space-y-3 list-none p-0 m-0">
              {session.attempts.map((a) => (
                <li key={a.id}>
                  <p className="text-caption text-ink-3">{a.prompt}</p>
                  <p className="text-body text-ink learner-text mt-1">{a.response}</p>
                  {a.retries.length > 0 && (
                    <p className="text-caption text-[var(--good)] mt-1">
                      Retried {a.retries.length}× — {a.retries.some((r) => r.passed) ? 'reproduced from memory' : 'attempted from memory'}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  )
}
