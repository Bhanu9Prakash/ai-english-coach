import { Link, Navigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Mic, RotateCcw, Sparkles, TrendingUp, Wand2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Lumi } from '@/components/domain/Lumi'
import { useStore } from '@/store/useStore'
import { ThemeToggle } from '@/components/domain/ThemeToggle'

export default function Landing() {
  const user = useStore((s) => s.data.user)
  if (user) return <Navigate to="/today" replace />

  return (
    <div className="min-h-dvh">
      <header className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Lumi size={30} />
          <span className="text-title-3 font-semibold tracking-[-0.02em]">Lucid</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" size="sm" asChildTo="/login">Log in</Button>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <section className="py-12 sm:py-20 lg:py-24 max-w-[46rem]">
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-4"
          >
            Adaptive English communication coach
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05 }}
            className="text-[clamp(2rem,6vw,3.5rem)] leading-[1.08] tracking-[-0.03em] font-semibold text-balance"
          >
            You already know English.
            <br />
            <span className="text-ink-3">Now say exactly what you mean.</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.12 }}
            className="text-body-lg text-ink-2 mt-6 max-w-[52ch] text-pretty"
          >
            Lucid listens to how you actually speak and write, finds the handful of habits
            holding you back, and builds every exercise out of your own language. Not a
            textbook. Not a chatbot. A coach that knows your English.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.18 }}
            className="mt-8 flex flex-col sm:flex-row gap-3"
          >
            <Button size="lg" asChildTo="/signup" iconAfter={<ArrowRight size={17} strokeWidth={2} />}>
              Take the 15-minute diagnostic
            </Button>
            <Button size="lg" variant="secondary" asChildTo="/signup?demo=1">
              Explore with sample data
            </Button>
          </motion.div>
          <p className="text-caption text-ink-3 mt-4">
            No card, no email verification. Everything stays in this browser.
          </p>
        </section>

        <section className="pb-16 sm:pb-24 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.article
              key={f.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.4, delay: i * 0.05 }}
              className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <span className="grid place-items-center size-9 rounded-[var(--radius-xs)] bg-[var(--surface-accent)] text-[var(--primary)] mb-4">
                <f.icon size={17} strokeWidth={1.75} />
              </span>
              <h2 className="text-title-3 text-ink">{f.title}</h2>
              <p className="text-body text-ink-2 mt-1.5 text-pretty">{f.body}</p>
            </motion.article>
          ))}
        </section>

        <section className="pb-20 sm:pb-28 max-w-[46rem]">
          <h2 className="text-title-2 text-ink mb-4">What makes it different</h2>
          <dl className="space-y-4 border-t border-[var(--border)] pt-4">
            {DIFFERENCES.map((d) => (
              <div key={d.q} className="grid sm:grid-cols-[13rem_1fr] gap-1 sm:gap-6">
                <dt className="text-label font-medium text-ink">{d.q}</dt>
                <dd className="text-body text-ink-2 m-0 text-pretty">{d.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t border-[var(--border)]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-caption text-ink-3">
            Lucid — a communication coach, not a language course.
          </p>
          <Link to="/signup" className="text-caption text-[var(--primary)] hover:underline">
            Start the diagnostic
          </Link>
        </div>
      </footer>
    </div>
  )
}

const FEATURES = [
  {
    icon: Sparkles,
    title: 'A diagnostic that listens',
    body: 'Fifteen minutes of speaking, writing and repair produces a profile across 22 dimensions — not one meaningless level.',
  },
  {
    icon: Wand2,
    title: 'Say It Better',
    body: 'Type or speak anything. Get the natural, professional and precise versions, with the differences explained — then say it yourself.',
  },
  {
    icon: RotateCcw,
    title: 'Retry is mandatory',
    body: 'Reading a correction teaches almost nothing. Lucid makes you re-produce the idea from memory, and checks that you did.',
  },
  {
    icon: Mic,
    title: 'Conversations that do not interrupt',
    body: 'The coach tracks your mistakes silently, then gives you three high-impact notes and one segment worth doing again.',
  },
  {
    icon: TrendingUp,
    title: 'Progress you can hear',
    body: 'Your first speaking sample sits next to today\'s. Same prompt, months apart. That comparison is the point.',
  },
  {
    icon: Sparkles,
    title: 'Your words become the syllabus',
    body: 'Every exercise is built from your own sentences, your own overused words, and the mistakes you actually repeat.',
  },
]

const DIFFERENCES = [
  {
    q: 'Not for beginners',
    a: 'This is for people who already work in English and still feel a gap between what they understand and what they can produce.',
  },
  {
    q: 'Production over recognition',
    a: 'Picking the right definition proves nothing. A word only counts as yours once you use it, unprompted, in more than one context.',
  },
  {
    q: 'Four kinds of feedback',
    a: 'Incorrect, unnatural, less precise, and simply optional are different things. Lucid never dresses up a style preference as a rule.',
  },
  {
    q: 'Gamification stays in its place',
    a: 'Streaks and XP exist to keep you coming back. They are never confused with evidence that your English is improving.',
  },
]
