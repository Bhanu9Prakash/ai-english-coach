import { useState } from 'react'
import { motion } from 'motion/react'
import { Bookmark, BookmarkCheck, Sparkles, Wand2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Textarea } from '@/components/ui/Field'
import { Tabs } from '@/components/ui/Tabs'
import { ThinkingState } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { Page } from '@/components/domain/AppShell'
import { AnnotatedText } from '@/components/domain/FeedbackPanel'
import { RetryStep } from '@/components/domain/RetryStep'
import { VoiceInput } from '@/components/domain/VoiceInput'
import { CLASS_META } from '@/components/domain/FeedbackPanel'
import { ai, AiError } from '@/engines/ai'
import { buildRetryTarget } from '@/engines/tutor'
import type { Variants } from '@/engines/tutor'
import { useStore } from '@/store/useStore'
import { wordCount } from '@/lib/text'
import { cn } from '@/components/ui/cn'

type Version = 'natural' | 'professional' | 'precise'

const VERSION_META: Record<Version, { label: string; blurb: string }> = {
  natural: { label: 'Natural', blurb: 'What a speaker would actually say. Same register as yours, just correct and idiomatic.' },
  professional: { label: 'Professional', blurb: 'How you would write it at work. Hedges trimmed, register lifted.' },
  precise: { label: 'Precise', blurb: 'The sharpest version. Committed rather than tentative — use it when you are confident.' },
}

const EXAMPLES = [
  'I think this thing is good but there can be some problems.',
  'Kindly do the needful regarding the deployment and revert back at the earliest.',
  'Yesterday I didn\'t went to the review because I was having some other works.',
  'The meeting was bad and we didn\'t decided anything.',
]

export default function SayItBetter() {
  const toast = useToast()
  const savePhrase = useStore((s) => s.savePhrase)
  const ingest = useStore((s) => s.ingestLanguage)
  const saved = useStore((s) => s.data.savedPhrases)

  const [input, setInput] = useState('')
  const [mode, setMode] = useState<'text' | 'voice'>('text')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Variants | null>(null)
  const [version, setVersion] = useState<Version>('natural')
  const [showRetry, setShowRetry] = useState(false)

  const run = async (text: string) => {
    if (wordCount(text) < 3) return
    setLoading(true)
    setError(null)
    setResult(null)
    setShowRetry(false)
    try {
      const r = await ai.rewrite({ text })
      setResult(r)
      setVersion('natural')
      ingest(text, 'say-it-better', r.findings)
    } catch (err) {
      setError(err instanceof AiError ? err.message : 'That did not work. Your sentence is still here — try again.')
    } finally {
      setLoading(false)
    }
  }

  const current = result ? result[version] : ''
  const isSaved = (phrase: string) => saved.some((p) => p.phrase.toLowerCase() === phrase.toLowerCase())

  return (
    <Page
      eyebrow="Flagship"
      title="Say It Better"
      description="Type or speak anything — a message you are about to send, something you said badly in a meeting, a sentence that came out wrong. You get it back three ways, with the differences explained. Then you say it yourself."
    >
      <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem] gap-6 lg:gap-8">
        <div className="min-w-0 space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <p className="text-label font-medium text-ink">Your sentence</p>
              <Button variant="ghost" size="sm" onClick={() => setMode((m) => (m === 'text' ? 'voice' : 'text'))}>
                {mode === 'text' ? 'Speak it instead' : 'Type it instead'}
              </Button>
            </div>

            {mode === 'text' ? (
              <>
                <Textarea
                  aria-label="Your sentence"
                  learner
                  rows={3}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Paste anything you have written, or something you wish you had said better."
                  counter={{ words: wordCount(input) }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) run(input.trim())
                  }}
                />
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <Button
                    onClick={() => run(input.trim())}
                    disabled={wordCount(input) < 3}
                    loading={loading}
                    loadingLabel="Rewriting"
                    icon={<Wand2 size={16} strokeWidth={1.75} />}
                  >
                    Say it better
                  </Button>
                  <span className="text-caption text-ink-3 hidden sm:inline">⌘↵</span>
                </div>
              </>
            ) : (
              <VoiceInput
                prompt=""
                helper="Say it the way you would in the moment."
                minWords={3}
                submitLabel="Say it better"
                onSubmit={(r) => { setInput(r.text); run(r.text) }}
              />
            )}

            {!result && !loading && (
              <div className="mt-5 pt-4 border-t border-[var(--border)]">
                <p className="text-caption text-ink-3 mb-2">Or try one of these</p>
                <div className="flex flex-wrap gap-1.5">
                  {EXAMPLES.map((e) => (
                    <button
                      key={e}
                      onClick={() => { setInput(e); setMode('text'); run(e) }}
                      className="text-left text-caption text-ink-2 rounded-[var(--radius-xs)] border border-[var(--border)] px-2.5 py-2 min-h-10 hover:bg-[var(--surface-2)] hover:text-ink transition-colors max-w-full truncate"
                    >
                      “{e}”
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {error && (
            <div role="alert" className="rounded-[var(--radius-sm)] border border-[var(--critical)]/30 bg-[var(--critical-soft)] px-4 py-3">
              <p className="text-label text-ink">{error}</p>
              <Button size="sm" className="mt-2" onClick={() => run(input.trim())}>Try again</Button>
            </div>
          )}

          {loading && (
            <ThinkingState
              message="Rewriting three ways"
              detail="Correcting what is wrong, then lifting register, then sharpening the claim."
            />
          )}

          {result && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="space-y-5"
            >
              <Card className="p-5">
                <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2">Original</p>
                <AnnotatedText text={result.original} findings={result.findings} />
              </Card>

              <div>
                <Tabs
                  tabs={(Object.keys(VERSION_META) as Version[]).map((v) => ({ id: v, label: VERSION_META[v].label }))}
                  value={version}
                  onChange={setVersion}
                />
                <motion.div
                  key={version}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24 }}
                >
                  <Card tone="accent" className="p-5 mt-3">
                    <p className="text-body-lg text-ink learner-text font-medium">{current}</p>
                    <p className="text-caption text-ink-2 mt-3 text-pretty">{VERSION_META[version].blurb}</p>
                    <div className="flex flex-wrap gap-2 mt-4">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={isSaved(current) ? <BookmarkCheck size={15} strokeWidth={1.75} /> : <Bookmark size={15} strokeWidth={1.75} />}
                        onClick={() => {
                          savePhrase(current, `Your "${VERSION_META[version].label.toLowerCase()}" version`, 'Say It Better')
                          toast('Saved. It will come back in your review queue.', 'success')
                        }}
                        disabled={isSaved(current)}
                      >
                        {isSaved(current) ? 'Saved' : 'Save this version'}
                      </Button>
                      <Button size="sm" onClick={() => setShowRetry(true)} icon={<Sparkles size={15} strokeWidth={1.75} />}>
                        Now say it yourself
                      </Button>
                    </div>
                  </Card>
                </motion.div>
              </div>

              {result.changes.length > 0 && (
                <section>
                  <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">What changed and why</p>
                  <ul className="space-y-2 list-none p-0 m-0">
                    {result.changes.map((c, i) => (
                      <li key={i}>
                        <Card className="p-3.5">
                          <div className="flex items-start gap-2.5">
                            <Chip
                              size="sm"
                              tone={c.kind === 'grammar' ? 'critical' : c.kind === 'tone' ? 'warn' : 'accent'}
                            >
                              {c.kind}
                            </Chip>
                            <div className="min-w-0">
                              <p className="text-label text-ink">
                                <span className="line-through text-ink-3">{c.from}</span>
                                <span className="mx-1.5 text-ink-3">→</span>
                                <strong className="font-semibold">{c.to}</strong>
                              </p>
                              <p className="text-body text-ink-2 mt-1 text-pretty">{c.why}</p>
                            </div>
                          </div>
                        </Card>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {showRetry && (
                <RetryStep
                  target={buildRetryTarget(current, result.findings)}
                  corrected={current}
                  onComplete={() => {
                    toast('Logged. That version is now in your review queue.', 'success')
                    setShowRetry(false)
                  }}
                />
              )}

              {result.savable.length > 0 && (
                <section>
                  <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2.5">Worth keeping</p>
                  <ul className="flex flex-wrap gap-2 list-none p-0 m-0">
                    {result.savable.map((s) => (
                      <li key={s.phrase}>
                        <button
                          onClick={() => {
                            savePhrase(s.phrase, s.meaning, 'Say It Better')
                            toast(`“${s.phrase}” saved to your vocabulary.`, 'success')
                          }}
                          disabled={isSaved(s.phrase)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] border px-2.5 py-1.5 text-label transition-colors min-h-10',
                            isSaved(s.phrase)
                              ? 'border-[var(--good)]/30 bg-[var(--good-soft)] text-[var(--good)]'
                              : 'border-[var(--border)] bg-[var(--surface)] text-ink hover:bg-[var(--surface-2)]',
                          )}
                        >
                          {isSaved(s.phrase) ? <BookmarkCheck size={13} strokeWidth={2} /> : <Bookmark size={13} strokeWidth={2} />}
                          {s.phrase}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </motion.div>
          )}
        </div>

        <aside className="space-y-3">
          <Card className="p-5">
            <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">How to read the marks</p>
            <ul className="space-y-2.5 list-none p-0 m-0">
              {(Object.keys(CLASS_META) as (keyof typeof CLASS_META)[]).map((k) => (
                <li key={k} className="flex items-start gap-2.5">
                  <Chip tone={CLASS_META[k].tone} size="sm">{CLASS_META[k].label}</Chip>
                  <span className="text-caption text-ink-2 flex-1 text-pretty">{CLASS_META[k].verb}</span>
                </li>
              ))}
            </ul>
            <p className="text-caption text-ink-3 mt-3.5 text-pretty">
              These are four different things. A style preference is never presented as a rule.
            </p>
          </Card>

          {saved.length > 0 && (
            <Card className="p-5">
              <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2.5">Recently saved</p>
              <ul className="space-y-2 list-none p-0 m-0">
                {saved.slice(0, 4).map((p) => (
                  <li key={p.id}>
                    <p className="text-label text-ink">{p.phrase}</p>
                    <p className="text-caption text-ink-3">
                      {p.timesReused > 0 ? `Reused ${p.timesReused}×` : 'Waiting in your review queue'}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>
    </Page>
  )
}
