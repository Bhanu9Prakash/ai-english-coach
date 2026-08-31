import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Database, LogOut, Trash2, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Input } from '@/components/ui/Field'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/Toast'
import { Page } from '@/components/domain/AppShell'
import { ThemeToggle } from '@/components/domain/ThemeToggle'
import { clearAudio } from '@/lib/audioStore'
import { toCEFR } from '@/data/skills'
import { cn } from '@/components/ui/cn'
import { useLevel, useStore } from '@/store/useStore'
import type { GoalId, SessionLength } from '@/types/model'

const GOAL_LABEL: Record<GoalId, string> = {
  'speak-confidently': 'Speak confidently',
  professional: 'Professional communication',
  grammar: 'Fix recurring mistakes',
  vocabulary: 'Wider vocabulary',
  pronunciation: 'Be easier to understand',
  interviews: 'Interviews',
  writing: 'Writing',
  natural: 'Sound more natural',
  'explain-ideas': 'Explain ideas clearly',
  presentations: 'Presentations',
  everyday: 'Everyday conversation',
  everything: 'All of it',
}

const LENGTHS: SessionLength[] = [5, 15, 30, 60]

export default function Settings() {
  const navigate = useNavigate()
  const toast = useToast()
  const data = useStore((s) => s.data)
  const setPreference = useStore((s) => s.setPreference)
  const setContext = useStore((s) => s.setContext)
  const setGoals = useStore((s) => s.setGoals)
  const logout = useStore((s) => s.logout)
  const resetProgress = useStore((s) => s.resetProgress)
  const loadDemo = useStore((s) => s.loadDemoData)
  const level = useLevel()

  const [context, setContextValue] = useState(data.profile.context)
  const [confirmReset, setConfirmReset] = useState(false)
  const p = data.preferences

  const doLogout = () => {
    logout()
    navigate('/', { replace: true })
  }

  return (
    <Page title="Profile" description="Your account, how practice is paced, and how the app looks.">
      <div className="max-w-[46rem] space-y-4">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="grid place-items-center size-12 shrink-0 rounded-full bg-[var(--primary-soft)] text-[var(--primary-soft-ink)] text-title-3 font-semibold">
                {(data.user?.name ?? '?').charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="text-title-3 text-ink">{data.user?.name}</p>
                <p className="text-caption text-ink-3 truncate">{data.user?.email}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-caption text-ink-3">Level {level.level}</p>
              <p className="text-label text-ink">{level.title}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 mt-4 pt-4 border-t border-[var(--border)]">
            {[
              ['Grammar', toCEFR(data.skills.grammar.value)],
              ['Active vocabulary', toCEFR(data.skills.activeVocabulary.value)],
              ['Speaking', toCEFR(data.skills.speakingFluency.value)],
              ['Streak', `${data.streak.current} days`],
            ].map(([l, v]) => (
              <span key={l} className="text-caption">
                <span className="text-ink-3">{l} </span>
                <span className="text-ink font-medium">{v}</span>
              </span>
            ))}
          </div>
        </Card>

        <Section title="Learning">
          <Row label="Daily goal" hint="How long a normal session should be. You can always extend.">
            <div role="radiogroup" aria-label="Daily goal" className="inline-flex gap-0.5 p-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)]">
              {LENGTHS.map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={p.dailyGoalMinutes === m}
                  onClick={() => setPreference('dailyGoalMinutes', m)}
                  className={cn(
                    'min-h-9 px-3 rounded-[var(--radius-xs)] text-label font-medium tabular transition-colors',
                    p.dailyGoalMinutes === m ? 'bg-[var(--surface-3)] text-ink border border-[var(--border)] shadow-sm' : 'text-ink-3 hover:text-ink-2',
                  )}
                >
                  {m}m
                </button>
              ))}
            </div>
          </Row>

          <Row label="Your goals" hint="These weight what the curriculum picks next." stack>
            <div className="flex flex-wrap gap-1.5 sm:justify-end w-full sm:max-w-sm">
              {(Object.keys(GOAL_LABEL) as GoalId[]).map((g) => {
                const on = data.profile.goals.includes(g)
                return (
                  <button
                    key={g}
                    role="checkbox"
                    aria-checked={on}
                    // Invisible expanded hit area rather than a bigger chip.
                    className="inline-flex items-center min-h-11 -my-1.5 px-0.5 rounded-[var(--radius-xs)]"
                    onClick={() =>
                      setGoals(on ? data.profile.goals.filter((x) => x !== g) : [...data.profile.goals, g])
                    }
                  >
                    <Chip tone={on ? 'accent' : 'neutral'} size="sm" icon={on ? <Check size={11} strokeWidth={3} /> : undefined}>
                      {GOAL_LABEL[g]}
                    </Chip>
                  </button>
                )
              })}
            </div>
          </Row>

          <div className="pt-4">
            <Input
              label="What you do"
              hint="Used to generate conversation scenarios out of your actual working life."
              value={context}
              onChange={(e) => setContextValue(e.target.value)}
              onBlur={() => { setContext(context); toast('Saved.') }}
              placeholder="a backend engineer on a payments team"
            />
          </div>
        </Section>

        <Section title="Appearance">
          <Row label="Theme" hint="Dark mode is a designed palette, not an inversion.">
            <ThemeToggle expanded />
          </Row>
          <Toggle
            label="Larger learner text"
            hint="Sets your own sentences one step bigger everywhere they appear."
            checked={p.largerLearnerText}
            onChange={(v) => setPreference('largerLearnerText', v)}
          />
        </Section>

        <Section title="Practice">
          <Toggle
            label="Voice input"
            hint="Every speaking exercise also has a typed path, so turning this off loses nothing."
            checked={p.voiceEnabled}
            onChange={(v) => setPreference('voiceEnabled', v)}
          />
          <Toggle
            label="Captions and transcripts"
            hint="Always show text alongside anything spoken."
            checked={p.captions}
            onChange={(v) => setPreference('captions', v)}
          />
          <Toggle
            label="Milestone celebrations"
            hint="Brief, evidence-based, and only when a real number changed."
            checked={p.celebrateMilestones}
            onChange={(v) => setPreference('celebrateMilestones', v)}
          />
          <Toggle
            label="Practice reminders"
            hint="A single daily nudge. Never a streak threat."
            checked={p.reminders}
            onChange={(v) => setPreference('reminders', v)}
          />
          {p.reminders && (
            <div className="pt-3">
              <Input
                label="Reminder time"
                type="time"
                value={p.reminderTime}
                onChange={(e) => setPreference('reminderTime', e.target.value)}
                className="max-w-[10rem]"
              />
            </div>
          )}
        </Section>

        <Section title="Accessibility">
          <Toggle
            label="Reduce motion"
            hint="Also honours your operating system setting automatically. Nothing becomes unreachable — motion never carries information on its own."
            checked={p.reduceMotion}
            onChange={(v) => setPreference('reduceMotion', v)}
          />
          <p className="text-caption text-ink-3 pt-3 text-pretty">
            Every chart carries a text summary and a table view, every icon has a label, and every
            interactive element is reachable by keyboard with a visible focus ring.
          </p>
        </Section>

        <Section title="Your data">
          <p className="text-body text-ink-2 text-pretty">
            Everything lives in this browser — your profile, history, recordings and skill
            estimates. Nothing is uploaded anywhere, and clearing your browser data removes it.
          </p>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 m-0">
            {[
              ['Sessions', data.sessions.filter((s) => s.completedAt).length],
              ['Conversations', data.conversations.filter((c) => c.endedAt).length],
              ['Words tracked', Object.keys(data.vocabulary).length],
              ['History points', data.skillHistory.length],
            ].map(([l, v]) => (
              <div key={String(l)} className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-3.5 py-3">
                <dt className="text-caption text-ink-3">{l}</dt>
                <dd className="text-label font-semibold text-ink m-0 mt-0.5 tabular">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2 mt-4">
            <Button
              variant="secondary"
              size="sm"
              icon={<Database size={15} strokeWidth={1.75} />}
              onClick={() => { loadDemo(); toast('Sample history loaded.', 'success') }}
            >
              Load sample history
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={<Trash2 size={15} strokeWidth={1.75} />}
              onClick={() => setConfirmReset(true)}
            >
              Reset all progress
            </Button>
          </div>
        </Section>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <p className="text-title-3 text-ink">Log out</p>
              <p className="text-caption text-ink-2 mt-0.5">
                Your progress stays in this browser and returns when you log back in.
              </p>
            </div>
            <Button variant="secondary" onClick={doLogout} icon={<LogOut size={16} strokeWidth={1.75} />}>
              Log out
            </Button>
          </div>
        </Card>

        <p className="text-caption text-ink-3 pb-4">
          Lucid — a communication coach, not a language course.
        </p>
      </div>

      <Sheet
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset all progress?"
        description="This cannot be undone."
        footer={
          <div className="flex gap-2">
            <Button variant="ghost" full onClick={() => setConfirmReset(false)}>Keep my progress</Button>
            <Button
              variant="danger"
              full
              onClick={async () => {
                await clearAudio()
                resetProgress()
                setConfirmReset(false)
                toast('Progress reset. Your account is still here.')
                navigate('/onboarding')
              }}
            >
              Reset everything
            </Button>
          </div>
        }
      >
        <div className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--critical)]/30 bg-[var(--critical-soft)] px-4 py-3">
          <TriangleAlert size={16} className="text-[var(--critical)] mt-0.5 shrink-0" strokeWidth={2} />
          <p className="text-label text-ink">
            This deletes your diagnostic, every skill estimate, {data.skillHistory.length} history
            points, {data.speakingSamples.length} speaking samples and your entire error memory.
            The longitudinal comparisons cannot be rebuilt.
          </p>
        </div>
      </Sheet>
    </Page>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <h2 className="text-title-3 text-ink mb-4">{title}</h2>
      <div className="divide-y divide-[var(--border)]">{children}</div>
    </Card>
  )
}

function Row({
  label,
  hint,
  children,
  /** Wide controls stack under their label on small screens rather than overflow. */
  stack,
}: {
  label: string
  hint?: string
  children: React.ReactNode
  stack?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0 flex-wrap">
      <div className="min-w-0 max-w-[26rem]">
        <p className="text-label font-medium text-ink">{label}</p>
        {hint && <p className="text-caption text-ink-2 mt-0.5 text-pretty">{hint}</p>}
      </div>
      <div className={stack ? 'w-full sm:w-auto sm:shrink-0 min-w-0' : 'shrink-0 min-w-0'}>{children}</div>
    </div>
  )
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0">
      <div className="min-w-0 max-w-[30rem]">
        <p className="text-label font-medium text-ink">{label}</p>
        {hint && <p className="text-caption text-ink-2 mt-0.5 text-pretty">{hint}</p>}
      </div>
      {/* The visual track stays 44x24; the button pads out to a 44px hit area. */}
      <button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="shrink-0 grid place-items-center h-11 w-11 -my-2.5 rounded-[var(--radius-sm)]"
      >
        <span
          className={cn(
            'relative block w-11 h-6 rounded-full transition-colors duration-[var(--dur-2)]',
            checked ? 'bg-[var(--primary)]' : 'bg-[var(--surface-2)] border border-[var(--border-strong)]',
          )}
        >
          <span
            className={cn(
              'absolute top-1/2 -translate-y-1/2 rounded-full bg-white shadow-sm transition-[left] duration-[var(--dur-2)]',
              checked ? 'left-[1.5rem]' : 'left-[0.2rem]',
            )}
            style={{ width: '1.125rem', height: '1.125rem' }}
          />
        </span>
      </button>
    </div>
  )
}
