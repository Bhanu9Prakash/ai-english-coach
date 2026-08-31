import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { Page } from '@/components/domain/AppShell'
import { LumiSays } from '@/components/domain/Lumi'
import { LEXICON } from '@/data/lexicon'
import { formatDate } from '@/lib/date'
import { useStore } from '@/store/useStore'

export default function WeeklyReport() {
  const navigate = useNavigate()
  const data = useStore((s) => s.data)
  const generate = useStore((s) => s.generateWeeklyReport)
  const addWord = useStore((s) => s.addWordToLearning)

  useEffect(() => { generate() }, [generate])

  const report = useMemo(
    () => [...data.reports].sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0],
    [data.reports],
  )

  if (!report || (report.practiceMinutes === 0 && report.speakingMinutes === 0)) {
    return (
      <Page title="Weekly report">
        <EmptyState
          icon={<Sparkles size={18} strokeWidth={1.75} />}
          title="Nothing to report yet this week"
          body="Your report is written from what you actually did — minutes spoken, words activated, accuracy moved, filler-word change. Practise a couple of times and it will have something honest to say."
          action={<Button onClick={() => navigate('/today')}>Start today's practice</Button>}
        />
      </Page>
    )
  }

  const accuracyDelta = report.grammarAccuracyEnd - report.grammarAccuracyStart
  const alternatives = report.vocabularyOpportunity.alternatives
    .map((w) => LEXICON.find((l) => l.word === w))
    .filter(Boolean)

  return (
    <Page
      eyebrow={`${formatDate(report.weekStart)} – ${formatDate(report.weekEnd)}`}
      title="Your week"
      action={<Button variant="secondary" onClick={() => navigate('/progress')}>Back to progress</Button>}
    >
      <div className="max-w-[46rem]">
        <LumiSays size={52}>
          <p className="text-pretty">
            Written from what you actually did this week — not from how long the app was open.
          </p>
        </LumiSays>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-7 m-0">
          {[
            { label: 'Spoke for', value: `${report.speakingMinutes} min` },
            { label: 'Practised', value: `${report.practiceMinutes} min` },
            { label: 'Words activated', value: report.wordsActivated },
            { label: 'Grammar accuracy', value: `${report.grammarAccuracyEnd}%` },
          ].map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.05 }}
              className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5"
            >
              <dt className="text-caption text-ink-3">{s.label}</dt>
              <dd className="text-title-2 font-semibold text-ink m-0 mt-0.5 tabular">{s.value}</dd>
            </motion.div>
          ))}
        </dl>

        <div className="grid sm:grid-cols-2 gap-3 mt-4">
          <Card className="p-4">
            <p className="text-caption text-ink-3">Grammar accuracy</p>
            <p className="flex items-baseline gap-2 mt-1">
              <span className="text-title-2 font-semibold text-ink tabular">
                {report.grammarAccuracyStart}% → {report.grammarAccuracyEnd}%
              </span>
            </p>
            <p
              className={`flex items-center gap-1 text-caption font-medium mt-1 ${
                accuracyDelta >= 0 ? 'text-[var(--good)]' : 'text-[var(--serious)]'
              }`}
            >
              {accuracyDelta >= 0 ? <TrendingUp size={13} strokeWidth={2} /> : <TrendingDown size={13} strokeWidth={2} />}
              {accuracyDelta >= 0 ? '+' : ''}{accuracyDelta} points this week
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-caption text-ink-3">Filler words</p>
            <p className="text-title-2 font-semibold text-ink tabular mt-1">
              {report.fillerChangePct === 0 ? 'Unchanged' : `${report.fillerChangePct > 0 ? '+' : ''}${report.fillerChangePct}%`}
            </p>
            <p
              className={`flex items-center gap-1 text-caption font-medium mt-1 ${
                report.fillerChangePct < 0
                  ? 'text-[var(--good)]'
                  : report.fillerChangePct === 0
                    ? 'text-ink-3'
                    : 'text-[var(--serious)]'
              }`}
            >
              {report.fillerChangePct < 0 ? (
                <>
                  <TrendingDown size={13} strokeWidth={2} />
                  Fewer than last week
                </>
              ) : report.fillerChangePct === 0 ? (
                'Level with last week'
              ) : (
                <>
                  <TrendingUp size={13} strokeWidth={2} />
                  More than last week
                </>
              )}
            </p>
          </Card>
        </div>

        <section className="mt-8">
          <h2 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2">Biggest improvement</h2>
          <p className="text-body-lg text-ink text-pretty">{report.biggestImprovement}</p>
        </section>

        <section className="mt-6">
          <h2 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2">Persistent weakness</h2>
          <p className="text-body-lg text-ink text-pretty">{report.persistentWeakness}</p>
          <p className="text-body text-ink-2 mt-2 text-pretty">
            This is not a scolding — it is the thing your next sessions will target first.
          </p>
        </section>

        <section className="mt-6">
          <h2 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2">Vocabulary opportunity</h2>
          <p className="text-body-lg text-ink text-pretty">
            You rely heavily on “{report.vocabularyOpportunity.overused}”.
          </p>
          <p className="text-body text-ink-2 mt-1.5 mb-3">Practise these instead:</p>
          <ul className="grid gap-2 sm:grid-cols-2 list-none p-0 m-0">
            {alternatives.map((w) => (
              <li key={w!.id}>
                <Card className="p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-label font-medium text-ink">{w!.word}</p>
                      <p className="text-caption text-ink-2 mt-0.5 text-pretty">{w!.nuance}</p>
                    </div>
                    {!data.vocabulary[w!.id] && (
                      <Button variant="ghost" size="sm" onClick={() => addWord(w!.id)} className="shrink-0">
                        Add
                      </Button>
                    )}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-8">
          <Card tone="accent" className="p-5">
            <h2 className="text-overline uppercase tracking-[0.08em] text-[var(--primary-soft-ink)] opacity-80 mb-2.5">
              Next week's focus
            </h2>
            <ul className="flex flex-wrap gap-1.5 list-none p-0 m-0">
              {report.nextFocus.map((f) => (
                <li key={f}><Chip tone="accent">{f}</Chip></li>
              ))}
            </ul>
            <p className="text-body text-ink-2 mt-3 text-pretty">
              Your daily plan already reflects this. You do not need to do anything with it.
            </p>
            <Button className="mt-4" onClick={() => navigate('/today')} iconAfter={<ArrowRight size={15} strokeWidth={2} />}>
              See today's practice
            </Button>
          </Card>
        </section>

        {data.reports.length > 1 && (
          <section className="mt-8 pb-4">
            <h2 className="text-title-3 text-ink mb-3">Earlier weeks</h2>
            <ul className="space-y-2 list-none p-0 m-0">
              {[...data.reports]
                .sort((a, b) => b.weekStart.localeCompare(a.weekStart))
                .slice(1, 6)
                .map((r) => (
                  <li key={r.id}>
                    <Card className="p-4 flex items-center justify-between gap-3">
                      <span className="text-label text-ink">
                        {formatDate(r.weekStart)} – {formatDate(r.weekEnd)}
                      </span>
                      <span className="text-caption text-ink-3 tabular">
                        {r.practiceMinutes} min · {r.wordsActivated} words
                      </span>
                    </Card>
                  </li>
                ))}
            </ul>
          </section>
        )}
      </div>
    </Page>
  )
}
