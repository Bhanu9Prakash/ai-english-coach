import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Flame,
  Mic,
  Sparkles,
  TrendingUp,
  Trophy,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { ProgressBar } from '@/components/ui/Progress'
import { Page } from '@/components/domain/AppShell'
import { BarChart, ChartFrame, LineChart, PracticeCalendar, StatTile } from '@/components/charts'
import { SkillPills } from '@/components/domain/SkillProfile'
import { skillMomentum, speakingComparison, trendOf } from '@/engines/progress'
import { vocabStats } from '@/engines/vocabulary'
import { SKILL_BY_ID, toCEFR } from '@/data/skills'
import { addDays, formatDate, startOfWeek, toISODate } from '@/lib/date'
import { useLevel, useStore } from '@/store/useStore'
import type { SkillId } from '@/types/model'

export default function Progress() {
  const navigate = useNavigate()
  const data = useStore((s) => s.data)
  const refreshProgress = useStore((s) => s.refreshProgress)
  const level = useLevel()

  useEffect(() => { refreshProgress() }, [refreshProgress])

  const snaps = data.snapshots
  const stats = useMemo(() => vocabStats(data.vocabulary), [data.vocabulary])
  const momentum = useMemo(() => skillMomentum(data), [data])
  const comparison = useMemo(() => speakingComparison(data), [data])

  const diagnostic = data.assessment?.resultScores ?? null

  const weekBars = useMemo(() => {
    const start = startOfWeek()
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i)
      const iso = toISODate(d)
      const goal = data.dailyGoals.find((g) => g.date === iso)
      return {
        label: formatDate(iso, { weekday: 'long' }),
        short: formatDate(iso, { weekday: 'narrow' }),
        value: goal?.minutesDone ?? 0,
        highlight: iso === toISODate(new Date()),
      }
    })
  }, [data.dailyGoals])

  if (snaps.length < 2) {
    return (
      <Page title="Progress">
        <EmptyState
          icon={<TrendingUp size={18} strokeWidth={1.75} />}
          title="Your history starts with your first session"
          body="Complete a practice session and this fills with your vocabulary growth, grammar accuracy, filler-word trend, and — once you have two speaking samples — a side-by-side of how you sounded then versus now."
          action={<Button onClick={() => navigate('/today')}>Start today's practice</Button>}
        />
      </Page>
    )
  }

  const grammarTrend = trendOf(snaps, 'grammarAccuracy', 7)
  const activeTrend = trendOf(snaps, 'activeVocabulary', 10)
  const fillerTrend = trendOf(snaps, 'fillerRate', 10)
  const diversityTrend = trendOf(snaps, 'vocabularyDiversity', 10)

  const labelled = (key: keyof (typeof snaps)[number]) =>
    snaps.slice(-16).map((s) => ({ x: formatDate(s.date), y: Number(s[key]) || 0 }))

  return (
    <Page
      title="Progress"
      wide
      description="Activity is not learning. Everything here measures whether your English is actually changing."
      action={
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => navigate('/progress/report')}>Weekly report</Button>
          <Button variant="secondary" onClick={() => navigate('/progress/history')}>History</Button>
        </div>
      }
    >
      {comparison && (
        <Card tone="accent" className="p-5 sm:p-6 mb-8">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0">
              <p className="text-overline uppercase tracking-[0.08em] text-[var(--primary-soft-ink)] opacity-80 mb-1.5">
                {comparison.days} days apart
              </p>
              <h2 className="text-title-2 text-ink text-balance">
                This is how you spoke then, and how you speak now.
              </h2>
            </div>
            <Button variant="secondary" onClick={() => navigate('/progress/history')} iconAfter={<ArrowRight size={15} strokeWidth={2} />}>
              Hear the difference
            </Button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 mt-5">
            <div className="rounded-[var(--radius-sm)] bg-[var(--surface)] p-4">
              <p className="text-caption text-ink-3 mb-2">Your diagnostic sample</p>
              <p className="text-body text-ink-2 learner-text line-clamp-4">{comparison.first.transcript}</p>
            </div>
            <div className="rounded-[var(--radius-sm)] bg-[var(--surface)] p-4">
              <p className="text-caption text-ink-3 mb-2">Your most recent sample</p>
              <p className="text-body text-ink learner-text line-clamp-4">{comparison.latest.transcript}</p>
            </div>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 m-0">
            <Delta label="Vocabulary variety" value={comparison.deltas.vocabularyDiversity} good />
            <Delta
              label="Filler words"
              value={comparison.deltas.fillerRate}
              good={false}
              zeroNote={comparison.latest.metrics.fillerCount === 0 ? 'none at all' : undefined}
            />
            <Delta label="Sentence length" value={comparison.deltas.meanSentenceLength} good />
            <Delta label="Clause density" value={comparison.deltas.clauseDensity} good />
          </dl>
        </Card>
      )}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <StatTile
          label="Active vocabulary"
          value={stats.active}
          delta={activeTrend.delta}
          deltaPeriod=" in 10 days"
          trend={snaps.slice(-12).map((s) => s.activeVocabulary)}
          icon={<BookOpen size={13} strokeWidth={1.75} />}
          hint={`${stats.passive} more understood but not yet produced`}
        />
        <StatTile
          label="Grammar accuracy"
          value={`${Math.round(grammarTrend.current)}%`}
          delta={grammarTrend.delta}
          deltaPeriod=" this week"
          trend={snaps.slice(-12).map((s) => s.grammarAccuracy)}
          icon={<Sparkles size={13} strokeWidth={1.75} />}
        />
        <StatTile
          label="Filler-word rate"
          value={`${(fillerTrend.current * 100).toFixed(1)}%`}
          delta={fillerTrend.delta * 100}
          deltaPeriod=" in 10 days"
          higherIsBetter={false}
          trend={snaps.slice(-12).map((s) => s.fillerRate)}
          icon={<Mic size={13} strokeWidth={1.75} />}
        />
        <StatTile
          label="Vocabulary diversity"
          value={Math.round(diversityTrend.current)}
          delta={diversityTrend.delta}
          deltaPeriod=" in 10 days"
          trend={snaps.slice(-12).map((s) => s.vocabularyDiversity)}
          icon={<TrendingUp size={13} strokeWidth={1.75} />}
          hint="MTLD — how far you range before repeating yourself"
        />
      </section>

      <div className="grid lg:grid-cols-2 gap-3 mb-8">
        <Card className="p-5">
          <ChartFrame
            headingLevel="h2"
            title="Passive to active vocabulary"
            summary={`Active production has moved from ${snaps[0].activeVocabulary} to ${snaps[snaps.length - 1].activeVocabulary} words. The gap between the lines is what you understand but do not yet say.`}
            legend={[
              { label: 'Active', color: 'var(--series-1)' },
              { label: 'Understood, not yet produced', color: 'var(--series-2)' },
            ]}
            table={{
              columns: ['Date', 'Active', 'Passive'],
              rows: snaps.slice(-12).map((s) => [formatDate(s.date), s.activeVocabulary, s.passiveVocabulary]),
            }}
          >
            <LineChart
              height={190}
              zeroBased
              series={[
                { label: 'Active', color: 'var(--series-1)', points: labelled('activeVocabulary') },
                { label: 'Understood, not yet produced', color: 'var(--series-2)', points: labelled('passiveVocabulary') },
              ]}
            />
          </ChartFrame>
        </Card>

        <Card className="p-5">
          <ChartFrame
            headingLevel="h2"
            title="Grammar accuracy"
            summary={`${Math.round(grammarTrend.current)}% of your attempts are now error-free, ${grammarTrend.delta >= 0 ? 'up' : 'down'} ${Math.abs(Math.round(grammarTrend.delta))} points on last week.`}
            table={{
              columns: ['Date', 'Accuracy %'],
              rows: snaps.slice(-12).map((s) => [formatDate(s.date), s.grammarAccuracy]),
            }}
          >
            <LineChart
              height={190}
              series={[{ label: 'Accuracy', color: 'var(--series-1)', points: labelled('grammarAccuracy') }]}
              formatY={(n) => `${Math.round(n)}%`}
            />
          </ChartFrame>
        </Card>

        <Card className="p-5">
          <ChartFrame
            headingLevel="h2"
            title="Filler words"
            summary={`Fillers now make up ${(fillerTrend.current * 100).toFixed(1)}% of what you say, ${fillerTrend.delta <= 0 ? 'down from' : 'up from'} ${(snaps[0].fillerRate * 100).toFixed(1)}% at your diagnostic. Lower is better.`}
            table={{
              columns: ['Date', 'Filler rate %'],
              rows: snaps.slice(-12).map((s) => [formatDate(s.date), (s.fillerRate * 100).toFixed(1)]),
            }}
          >
            <LineChart
              height={190}
              zeroBased
              series={[{ label: 'Filler rate', color: 'var(--series-1)', points: snaps.slice(-16).map((s) => ({ x: formatDate(s.date), y: s.fillerRate * 100 })) }]}
              formatY={(n) => `${n.toFixed(1)}%`}
            />
          </ChartFrame>
        </Card>

        <Card className="p-5">
          <ChartFrame
            headingLevel="h2"
            title="This week"
            summary={`${weekBars.reduce((n, b) => n + b.value, 0)} minutes practised so far this week against a ${data.preferences.dailyGoalMinutes}-minute daily goal.`}
            table={{
              columns: ['Day', 'Minutes'],
              rows: weekBars.map((b) => [b.label, b.value]),
            }}
          >
            <BarChart
              bars={weekBars}
              height={170}
              goal={data.preferences.dailyGoalMinutes}
              goalLabel={`Goal ${data.preferences.dailyGoalMinutes}m`}
              formatValue={(n) => `${Math.round(n)} min`}
            />
          </ChartFrame>
        </Card>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem] gap-3 mb-8">
        <Card className="p-5">
          <ChartFrame
            headingLevel="h2"
            title="Practice calendar"
            summary={`${data.streak.totalDays} practice days recorded. Current streak ${data.streak.current}, longest ${data.streak.longest}.`}
          >
            <PracticeCalendar goals={data.dailyGoals} onSelect={() => navigate('/progress/history')} />
          </ChartFrame>
        </Card>

        <div className="space-y-3">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-label text-ink-2">
                <Flame size={15} strokeWidth={2} className="text-[var(--serious)]" />
                Current streak
              </span>
              <span className="text-title-2 font-semibold text-ink tabular">{data.streak.current}</span>
            </div>
            <hr className="my-3 border-[var(--border)]" />
            <div className="flex items-center justify-between text-label">
              <span className="text-ink-2">Longest</span>
              <span className="text-ink tabular">{data.streak.longest} days</span>
            </div>
            <div className="flex items-center justify-between text-label mt-1.5">
              <span className="text-ink-2">Total practice days</span>
              <span className="text-ink tabular">{data.streak.totalDays}</span>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-3 mb-2">
              <span className="text-label text-ink-2">Level {level.level}</span>
              <span className="text-caption text-ink-3 tabular">{level.total} XP</span>
            </div>
            <ProgressBar value={level.into} max={level.needed} size="sm" />
            <p className="text-caption text-ink-3 mt-2">{level.title}</p>
            <p className="text-caption text-ink-3 mt-3 text-pretty">
              XP tracks effort, not ability. The numbers above are the ones that say whether your
              English is improving.
            </p>
          </Card>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-3 mb-8">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-title-3 text-ink">Communication profile</h2>
              <p className="text-caption text-ink-2 mt-0.5">Per dimension — never one overall level.</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/progress/profile')}>
              See all 22
            </Button>
          </div>
          <SkillPills
            skills={data.skills}
            ids={['grammar', 'vocabularyRecognition', 'activeVocabulary', 'speakingFluency', 'clarity', 'professionalCommunication'] as SkillId[]}
          />
          {diagnostic && (
            <div className="mt-4 pt-4 border-t border-[var(--border)]">
              <p className="text-caption text-ink-3 mb-2.5">Change since your diagnostic</p>
              <ul className="space-y-1.5 list-none p-0 m-0">
                {(['activeVocabulary', 'grammar', 'speakingFluency'] as SkillId[]).map((id) => {
                  const delta = Math.round(data.skills[id].value - diagnostic[id])
                  return (
                    <li key={id} className="flex items-center justify-between gap-2 text-label">
                      <span className="text-ink-2">{SKILL_BY_ID[id].label}</span>
                      <span className="flex items-center gap-2">
                        <span className="text-caption text-ink-3">{toCEFR(diagnostic[id])} → {toCEFR(data.skills[id].value)}</span>
                        <Chip tone={delta >= 0 ? 'good' : 'serious'} size="sm">
                          {delta >= 0 ? '+' : ''}{delta}
                        </Chip>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="text-title-3 text-ink mb-4">Moving and stuck</h2>
          {momentum.improving.length > 0 && (
            <>
              <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2.5">Improving fastest</p>
              <ul className="space-y-2 list-none p-0 m-0 mb-4">
                {momentum.improving.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2">
                    <span className="text-label text-ink">{SKILL_BY_ID[m.id].label}</span>
                    <Chip tone="good" size="sm">+{m.delta}</Chip>
                  </li>
                ))}
              </ul>
            </>
          )}
          {momentum.plateaued.length > 0 && (
            <>
              <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2.5">Plateaued</p>
              <ul className="space-y-2 list-none p-0 m-0">
                {momentum.plateaued.map((id) => (
                  <li key={id} className="flex items-center justify-between gap-2">
                    <span className="text-label text-ink-2">{SKILL_BY_ID[id].label}</span>
                    <span className="text-caption text-ink-3">needs a different angle</span>
                  </li>
                ))}
              </ul>
              <p className="text-caption text-ink-3 mt-3 text-pretty">
                A plateau usually means the exercises stopped being hard enough. Your next sessions
                will push these.
              </p>
            </>
          )}
        </Card>
      </div>

      <section className="grid lg:grid-cols-2 gap-3">
        <Card className="p-5">
          <h2 className="text-title-3 text-ink mb-3">Mistakes you no longer make</h2>
          {data.errors.filter((e) => e.status === 'eliminated').length === 0 ? (
            <p className="text-body text-ink-2 text-pretty">
              None yet. An error moves here once you have gone 45 clean sentences without it —
              which is a real threshold, not a participation trophy.
            </p>
          ) : (
            <ul className="space-y-2.5 list-none p-0 m-0">
              {data.errors
                .filter((e) => e.status === 'eliminated')
                .map((e) => (
                  <li key={e.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-label text-ink">{e.label}</p>
                      <p className="text-caption text-ink-3">
                        Made it {e.occurrences.length} times. Not once in your last {e.cleanStreak} sentences.
                      </p>
                    </div>
                    <Chip tone="good" size="sm">Gone</Chip>
                  </li>
                ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Trophy size={16} strokeWidth={1.75} className="text-ink-3" />
            <h2 className="text-title-3 text-ink">Achievements</h2>
          </div>
          <ul className="space-y-3 list-none p-0 m-0">
            {data.achievements
              .slice()
              .sort((a, b) => (b.unlockedAt ? 1 : 0) - (a.unlockedAt ? 1 : 0) || b.progress / b.target - a.progress / a.target)
              .slice(0, 5)
              .map((a) => (
                <li key={a.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-label text-ink">{a.title}</p>
                      <p className="text-caption text-ink-2 text-pretty">{a.description}</p>
                    </div>
                    {a.unlockedAt ? (
                      <Chip tone="good" size="sm">Earned</Chip>
                    ) : (
                      <span className="text-caption text-ink-3 tabular shrink-0">{a.progress}/{a.target}</span>
                    )}
                  </div>
                  {!a.unlockedAt && (
                    <ProgressBar className="mt-1.5" value={a.progress} max={a.target} size="sm" />
                  )}
                </li>
              ))}
          </ul>
        </Card>
      </section>

      <div className="mt-8 flex flex-wrap gap-2 pb-4">
        <Button variant="secondary" onClick={() => navigate('/progress/history')} icon={<CalendarDays size={16} strokeWidth={1.75} />}>
          Full practice history
        </Button>
        <Button variant="secondary" onClick={() => navigate('/progress/report')}>
          This week's report
        </Button>
      </div>
    </Page>
  )
}

function Delta({
  label,
  value,
  good,
  zeroNote,
}: {
  label: string
  value: number
  good: boolean
  /** Shown instead of "-100%", which reads as a glitch rather than a result. */
  zeroNote?: string
}) {
  const positive = value > 0
  const isGood = good ? positive : !positive
  return (
    <div className="rounded-[var(--radius-sm)] bg-[var(--surface)] px-3.5 py-3">
      <dt className="text-caption text-ink-3">{label}</dt>
      <dd
        className={`text-title-3 font-semibold m-0 mt-0.5 tabular ${isGood ? 'text-[var(--good)]' : 'text-[var(--serious)]'}`}
      >
        {zeroNote ?? `${positive ? '+' : ''}${Math.round(value)}%`}
      </dd>
    </div>
  )
}
