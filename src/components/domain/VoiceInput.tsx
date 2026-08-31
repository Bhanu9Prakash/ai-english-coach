import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Keyboard, Mic, Square, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Field'
import { cn } from '@/components/ui/cn'
import { formatDuration } from '@/lib/date'
import { messageFor, speechSupport, startSpeechSession, type SpeechErrorKind, type SpeechSession } from '@/lib/speech'
import { wordCount } from '@/lib/text'

export interface VoiceResult {
  text: string
  modality: 'speech' | 'text'
  durationMs: number
  audio: Blob | null
}

/**
 * Speaking surface. The typed path has equal standing — it is a labelled
 * button, not a hidden fallback — because voice is an enhancement and the
 * product has to be complete without it.
 */
export function VoiceInput({
  prompt,
  helper,
  seconds,
  minWords = 0,
  onSubmit,
  submitLabel = 'Submit',
  autoStopAtLimit = true,
  initialMode,
}: {
  prompt: string
  helper?: string
  /** Optional target duration. Shown as a countdown; never a hard cut-off. */
  seconds?: number
  minWords?: number
  onSubmit: (result: VoiceResult) => void
  submitLabel?: string
  autoStopAtLimit?: boolean
  initialMode?: 'voice' | 'text'
}) {
  const canSpeak = speechSupport.recognition || speechSupport.recording
  const [mode, setMode] = useState<'voice' | 'text'>(initialMode ?? (canSpeak ? 'voice' : 'text'))
  const [recording, setRecording] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interim, setInterim] = useState('')
  const [level, setLevel] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<{ kind: SpeechErrorKind; message: string } | null>(null)
  const [typed, setTyped] = useState('')
  const [audio, setAudio] = useState<Blob | null>(null)
  const [durationMs, setDurationMs] = useState(0)

  const sessionRef = useRef<SpeechSession | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => () => { sessionRef.current?.cancel(); if (timerRef.current) clearInterval(timerRef.current) }, [])

  const start = async () => {
    setError(null)
    setTranscript('')
    setInterim('')
    setElapsed(0)
    setRecording(true)
    timerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000)
    sessionRef.current = await startSpeechSession({
      onTranscript: (full, partial) => { setTranscript(full); setInterim(partial) },
      onLevel: setLevel,
      onError: (kind, message) => {
        setError({ kind, message })
        if (kind === 'permission' || kind === 'unsupported') {
          setRecording(false)
          setMode('text')
          if (timerRef.current) clearInterval(timerRef.current)
        }
      },
      onEnd: ({ transcript: t, durationMs: d, audio: a }) => {
        setTranscript((prev) => t || prev)
        setDurationMs(d)
        setAudio(a)
        setInterim('')
        setRecording(false)
        setLevel(0)
        if (timerRef.current) clearInterval(timerRef.current)
      },
    })
  }

  const stop = () => sessionRef.current?.stop()

  useEffect(() => {
    if (recording && seconds && autoStopAtLimit && elapsed >= seconds) stop()
  }, [elapsed, recording, seconds, autoStopAtLimit])

  const value = mode === 'voice' ? transcript : typed
  const words = wordCount(value)
  const ready = words >= Math.max(minWords, 3)
  const remaining = seconds ? Math.max(0, seconds - elapsed) : null

  return (
    <div className="space-y-5">
      <div>
        <p className="text-body-lg text-ink text-pretty">{prompt}</p>
        {helper && <p className="text-body text-ink-2 mt-2 text-pretty">{helper}</p>}
      </div>

      {mode === 'voice' ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex flex-col items-center gap-4">
            <button
              type="button"
              onClick={recording ? stop : start}
              aria-label={recording ? 'Stop recording' : 'Start recording'}
              className={cn(
                'relative grid place-items-center rounded-full transition-colors duration-[var(--dur-2)]',
                'size-20 sm:size-24',
                recording
                  ? 'bg-[var(--critical)] text-white'
                  : 'bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]',
              )}
            >
              {recording && (
                <motion.span
                  className="absolute inset-0 rounded-full bg-[var(--critical)] opacity-30"
                  animate={{ scale: 1 + level * 0.35 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                  aria-hidden="true"
                />
              )}
              <span className="relative">
                {recording ? <Square size={26} fill="currentColor" /> : <Mic size={28} strokeWidth={1.75} />}
              </span>
            </button>

            <p className="text-label text-ink-2 tabular" aria-live="polite">
              {recording
                ? remaining != null
                  ? `Recording — ${formatDuration(remaining * 1000)} left`
                  : `Recording — ${formatDuration(elapsed * 1000)}`
                : transcript
                  ? `${words} words captured`
                  : seconds
                    ? `Tap to speak for about ${seconds} seconds`
                    : 'Tap to speak'}
            </p>

            {(transcript || interim) && (
              <div className="w-full rounded-[var(--radius-sm)] bg-[var(--surface-2)] p-4">
                <p className="text-caption text-ink-3 mb-1.5">Live transcript</p>
                <p className="text-body-lg text-ink learner-text">
                  {transcript}
                  {interim && <span className="text-ink-3"> {interim}</span>}
                </p>
              </div>
            )}
          </div>

          {transcript && !recording && (
            <div className="mt-4">
              <Textarea
                label="Edit if the transcription got something wrong"
                learner
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                rows={3}
              />
            </div>
          )}
        </div>
      ) : (
        <Textarea
          label="Your answer"
          learner
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          rows={6}
          placeholder="Write it the way you would actually say it."
          counter={{ words, target: minWords || undefined }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && ready) {
              onSubmit({ text: typed.trim(), modality: 'text', durationMs: 0, audio: null })
            }
          }}
        />
      )}

      {error && (
        <div
          className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--warn)]/30 bg-[var(--warn-soft)] px-3.5 py-3"
          role="status"
        >
          <TriangleAlert size={16} className="text-[var(--warn)] mt-0.5 shrink-0" strokeWidth={2} />
          <p className="text-label text-ink">{error.message}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          onClick={() =>
            onSubmit({
              text: value.trim(),
              modality: mode === 'voice' ? 'speech' : 'text',
              durationMs: mode === 'voice' ? durationMs || elapsed * 1000 : 0,
              audio: mode === 'voice' ? audio : null,
            })
          }
          disabled={!ready || recording}
          size="lg"
        >
          {submitLabel}
        </Button>
        {canSpeak && (
          <Button
            variant="ghost"
            onClick={() => {
              if (recording) sessionRef.current?.cancel()
              setRecording(false)
              setMode((m) => (m === 'voice' ? 'text' : 'voice'))
            }}
            icon={mode === 'voice' ? <Keyboard size={16} strokeWidth={1.75} /> : <Mic size={16} strokeWidth={1.75} />}
          >
            {mode === 'voice' ? 'Type instead' : 'Speak instead'}
          </Button>
        )}
        {!ready && value.length > 0 && (
          <p className="text-caption text-ink-3">
            {minWords ? `About ${minWords} words is enough.` : 'A little more, then submit.'}
          </p>
        )}
      </div>
      {!canSpeak && (
        <p className="text-caption text-ink-3">{messageFor('unsupported')}</p>
      )}
    </div>
  )
}
