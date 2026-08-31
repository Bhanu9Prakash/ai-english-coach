import { useState } from 'react'
import { motion } from 'motion/react'
import { CircleCheck, Eye, EyeOff, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Field'
import { Card } from '@/components/ui/Card'
import { VoiceInput } from './VoiceInput'
import { gradeRetry, retryFeedback, type RetryTarget } from '@/engines/tutor'
import type { RetryAttempt } from '@/types/model'

/**
 * The retry.
 *
 * The whole point is that the correction is hidden while the learner
 * re-produces the idea. Reading a correction and clicking Next teaches almost
 * nothing; reproducing it from memory is where the learning happens. So the
 * corrected text is behind a deliberate "peek" that the learner has to choose,
 * and the attempt is graded on whether the corrected features actually appear.
 */
export function RetryStep({
  target,
  corrected,
  onComplete,
  modality = 'text',
}: {
  target: RetryTarget
  corrected: string
  onComplete: (attempt: RetryAttempt) => void
  modality?: 'text' | 'speech'
}) {
  const [value, setValue] = useState('')
  const [attempt, setAttempt] = useState<RetryAttempt | null>(null)
  const [peeking, setPeeking] = useState(false)
  const [tries, setTries] = useState(0)

  const grade = (response: string) => {
    const result = gradeRetry(response, target, corrected)
    setAttempt(result)
    setTries((t) => t + 1)
    if (result.passed) setTimeout(() => onComplete(result), 900)
  }

  if (attempt?.passed) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--good)]/25 bg-[var(--good-soft)] px-4 py-3.5"
      >
        <CircleCheck size={17} className="text-[var(--good)] mt-0.5 shrink-0" strokeWidth={2} />
        <div>
          <p className="text-label font-medium text-ink">{retryFeedback(attempt, target)}</p>
          <p className="text-caption text-ink-2 mt-0.5">
            That is the version that will stick, because you produced it.
          </p>
        </div>
      </motion.div>
    )
  }

  return (
    <Card tone="accent" className="p-5">
      <div className="flex items-start gap-3">
        <span className="grid place-items-center size-8 shrink-0 rounded-[var(--radius-xs)] bg-[var(--surface)] text-[var(--primary)]">
          <RotateCcw size={16} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-title-3 text-ink">Your turn</h3>
          <p className="text-body text-ink-2 mt-1 text-pretty">{target.prompt}</p>

          <div className="mt-4">
            {modality === 'speech' ? (
              <VoiceInput
                prompt=""
                onSubmit={(r) => grade(r.text)}
                submitLabel="Check my version"
                minWords={3}
              />
            ) : (
              <>
                <Textarea
                  label="Say it again, your way"
                  learner
                  rows={3}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="From memory — do not copy the correction."
                  error={attempt && !attempt.passed ? retryFeedback(attempt, target) : undefined}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && value.trim()) grade(value.trim())
                  }}
                />
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <Button onClick={() => grade(value.trim())} disabled={value.trim().length < 4}>
                    Check my version
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPeeking((p) => !p)}
                    icon={peeking ? <EyeOff size={15} strokeWidth={1.75} /> : <Eye size={15} strokeWidth={1.75} />}
                  >
                    {peeking ? 'Hide it again' : 'Show me the correction'}
                  </Button>
                </div>
              </>
            )}
          </div>

          {peeking && (
            <motion.p
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-3 text-body-lg text-ink-2 learner-text border-l-2 border-[var(--border-accent)] pl-3"
            >
              {corrected}
            </motion.p>
          )}

          {tries >= 2 && !peeking && (
            <p className="text-caption text-ink-3 mt-3">
              Two attempts is plenty — peeking now is fine. Getting it into your own words matters
              more than getting it first time.
            </p>
          )}

          {tries >= 1 && attempt && !attempt.passed && (
            <Button
              variant="ghost"
              size="sm"
              className="mt-2 -ml-2"
              onClick={() => onComplete(attempt)}
            >
              Move on for now
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}
