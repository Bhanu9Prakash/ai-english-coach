import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Target } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { LumiSays } from '@/components/domain/Lumi'
import { SkillProfile } from '@/components/domain/SkillProfile'
import { scoreAssessment } from '@/engines/diagnostic'
import { SKILL_BY_ID, toCEFR } from '@/data/skills'
import { useStore } from '@/store/useStore'

export default function DiagnosticResults() {
  const navigate = useNavigate()
  const data = useStore((s) => s.data)
  const assessment = data.assessment

  const result = useMemo(
    () => (assessment?.responses.length ? scoreAssessment(assessment.responses) : null),
    [assessment],
  )

  if (!result) {
    return (
      <div className="min-h-dvh grid place-items-center px-4">
        <div className="text-center">
          <p className="text-body text-ink-2">We do not have a diagnostic for you yet.</p>
          <Button className="mt-4" asChildTo="/diagnostic">Take the diagnostic</Button>
        </div>
      </div>
    )
  }

  const gap = Math.round(result.scores.vocabularyRecognition - result.scores.activeVocabulary)

  return (
    <div className="min-h-dvh">
      <main className="mx-auto w-full max-w-[46rem] px-4 sm:px-6 py-8 sm:py-12">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
          <LumiSays size={60} mood="pleased">
            <p className="text-overline uppercase tracking-[0.08em] text-ink-3">Your communication profile</p>
            <h1 className="text-title-1 text-ink mt-1.5 text-balance">{result.headlineInsight}</h1>
          </LumiSays>
        </motion.div>

        {gap >= 10 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.12 }}
          >
            <Card tone="accent" className="p-5 mt-7">
              <p className="text-overline uppercase tracking-[0.08em] text-[var(--primary-soft-ink)] opacity-80 mb-3">
                The gap that matters most
              </p>
              <div className="flex items-end gap-6">
                <div>
                  <p className="text-display font-semibold text-ink leading-none">
                    {toCEFR(result.scores.vocabularyRecognition)}
                  </p>
                  <p className="text-caption text-ink-2 mt-1.5">Vocabulary you recognise</p>
                </div>
                <div className="flex-1 pb-3">
                  <div className="h-px bg-[var(--border-accent)] relative">
                    <span className="absolute left-1/2 -translate-x-1/2 -top-2.5 bg-[var(--surface-accent)] px-2 text-caption font-medium text-[var(--primary-soft-ink)] tabular">
                      {gap} points
                    </span>
                  </div>
                </div>
                <div>
                  <p className="text-display font-semibold text-ink leading-none">
                    {toCEFR(result.scores.activeVocabulary)}
                  </p>
                  <p className="text-caption text-ink-2 mt-1.5">Vocabulary you produce</p>
                </div>
              </div>
            </Card>
          </motion.div>
        )}

        <section className="mt-8">
          <h2 className="text-title-3 text-ink mb-2">What I heard</h2>
          <p className="text-body text-ink-2 text-pretty">{result.interpretation}</p>
        </section>

        {result.evidence.length > 0 && (
          <section className="mt-6">
            <h2 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">Measured from your answers</h2>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 m-0">
              {result.evidence.map((e) => (
                <div key={e.label} className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-3.5 py-3">
                  <dt className="text-caption text-ink-3">{e.label}</dt>
                  <dd className="text-label font-medium text-ink m-0 mt-0.5 tabular">{e.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <section className="mt-8 grid gap-3 sm:grid-cols-2">
          <Card className="p-5">
            <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2.5">Strongest</p>
            <ul className="space-y-1.5 list-none p-0">
              {result.strengths.map((id) => (
                <li key={id} className="flex items-center justify-between gap-2">
                  <span className="text-label text-ink">{SKILL_BY_ID[id].label}</span>
                  <Chip tone="good" size="sm">{toCEFR(result.scores[id])}</Chip>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-5">
            <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2.5">Biggest opportunity</p>
            <ul className="space-y-1.5 list-none p-0">
              {result.opportunities.map((id) => (
                <li key={id} className="flex items-center justify-between gap-2">
                  <span className="text-label text-ink">{SKILL_BY_ID[id].label}</span>
                  <Chip tone="serious" size="sm">{toCEFR(result.scores[id])}</Chip>
                </li>
              ))}
            </ul>
          </Card>
        </section>

        <section className="mt-8">
          <Card className="p-5">
            <div className="flex items-start gap-3">
              <span className="grid place-items-center size-9 shrink-0 rounded-[var(--radius-xs)] bg-[var(--surface-accent)] text-[var(--primary)]">
                <Target size={17} strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <h2 className="text-title-3 text-ink">
                  Where we start: {SKILL_BY_ID[result.primaryGap.skillId].label.toLowerCase()}
                </h2>
                <p className="text-body text-ink-2 mt-1.5 text-pretty">{result.primaryGap.detail}</p>
              </div>
            </div>
          </Card>
        </section>

        <section className="mt-8">
          <h2 className="text-title-2 text-ink mb-1">All 22 dimensions</h2>
          <p className="text-body text-ink-2 mb-5 text-pretty">
            One number would hide the thing that matters. These update every time you practise.
          </p>
          <SkillProfile skills={data.skills} />
        </section>

        <div className="sticky bottom-0 -mx-4 sm:-mx-6 mt-10 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm safe-b">
          <div className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
            <p className="text-caption text-ink-3 hidden sm:block">
              Your first session is already built from these answers.
            </p>
            <Button size="lg" onClick={() => navigate('/today')} iconAfter={<ArrowRight size={16} strokeWidth={2} />}>
              See today's practice
            </Button>
          </div>
        </div>
      </main>
    </div>
  )
}
