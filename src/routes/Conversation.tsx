import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, Mic, Send, Square } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Sheet } from '@/components/ui/Sheet'
import { cn } from '@/components/ui/cn'
import { ai } from '@/engines/ai'
import { buildConversationFeedback } from '@/engines/conversation'
import { SCENARIO_BY_ID } from '@/data/scenarios'
import { formatDuration } from '@/lib/date'
import { uid } from '@/lib/id'
import { speechSupport, startSpeechSession, type SpeechSession } from '@/lib/speech'
import { wordCount } from '@/lib/text'
import { useStore } from '@/store/useStore'
import type { ConversationSession, Scenario } from '@/types/model'

export default function Conversation() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const stored = useStore((s) => s.data.conversations.find((c) => c.id === id))
  const customScenarios = useStore((s) => s.data.customScenarios)
  const save = useStore((s) => s.saveConversation)
  const vocabulary = useStore((s) => s.data.vocabulary)

  const [convo, setConvo] = useState<ConversationSession | null>(stored ?? null)
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [recording, setRecording] = useState(false)
  const [interim, setInterim] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [micError, setMicError] = useState<string | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const sessionRef = useRef<SpeechSession | null>(null)
  const startedAt = useRef(Date.now())

  const scenario: Scenario | undefined =
    (convo && (SCENARIO_BY_ID[convo.scenarioId] ?? customScenarios.find((s) => s.id === convo.scenarioId))) ??
    undefined

  useEffect(() => { if (!stored) navigate('/coach', { replace: true }) }, [stored, navigate])
  useEffect(() => {
    const t = setInterval(() => setElapsed(Math.round((Date.now() - startedAt.current) / 1000)), 1000)
    return () => { clearInterval(t); sessionRef.current?.cancel() }
  }, [])
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [convo?.turns.length, thinking])

  if (!convo || !scenario) return null

  const send = async (text: string) => {
    if (wordCount(text) < 2) return
    const at = new Date().toISOString()
    const withLearner: ConversationSession = {
      ...convo,
      turns: [...convo.turns, { id: uid('turn'), role: 'learner', text: text.trim(), at }],
    }
    setConvo(withLearner)
    setInput('')
    setThinking(true)

    try {
      const reply = await ai.converse({ scenario, turns: withLearner.turns, learnerText: text })
      const next: ConversationSession = {
        ...withLearner,
        turns: [
          ...withLearner.turns.map((t, i) =>
            i === withLearner.turns.length - 1 ? { ...t, beat: reply.beat, findings: reply.silentFindings } : t,
          ),
          { id: uid('turn'), role: 'coach' as const, text: reply.text, at: new Date().toISOString(), beat: reply.beat },
        ],
        silentFindings: [...withLearner.silentFindings, ...reply.silentFindings],
      }
      setConvo(next)
      save(next)
      if (reply.shouldClose) setTimeout(() => setConfirmEnd(true), 900)
    } catch {
      const next: ConversationSession = {
        ...withLearner,
        turns: [
          ...withLearner.turns,
          {
            id: uid('turn'),
            role: 'coach' as const,
            text: 'Sorry — I lost you for a second there. Say that again?',
            at: new Date().toISOString(),
          },
        ],
      }
      setConvo(next)
      save(next)
    } finally {
      setThinking(false)
    }
  }

  const toggleRecording = async () => {
    if (recording) return sessionRef.current?.stop()
    setMicError(null)
    setRecording(true)
    sessionRef.current = await startSpeechSession({
      onTranscript: (full, partial) => { setInput(full); setInterim(partial) },
      onError: (_, message) => { setMicError(message); setRecording(false) },
      onEnd: ({ transcript }) => {
        setRecording(false)
        setInterim('')
        if (transcript.trim()) send(transcript)
      },
    })
  }

  const end = () => {
    const minutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000))
    const ended: ConversationSession = {
      ...convo,
      endedAt: new Date().toISOString(),
      minutes,
      feedback: buildConversationFeedback(convo, scenario, vocabulary),
    }
    save(ended)
    navigate(`/coach/${convo.id}/feedback`, { replace: true })
  }

  const learnerTurns = convo.turns.filter((t) => t.role === 'learner').length

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--plane)]">
      <header className="safe-t sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto max-w-[46rem] px-4 sm:px-6 py-2.5 flex items-center gap-3">
          <button
            onClick={() => setConfirmEnd(true)}
            aria-label="End conversation"
            className="grid place-items-center size-11 -ml-2 rounded-[var(--radius-sm)] text-ink-3 hover:text-ink hover:bg-[var(--surface-2)]"
          >
            <ChevronLeft size={20} strokeWidth={1.75} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-label font-medium text-ink truncate min-w-0">{scenario.title}</h1>
            <p className="text-caption text-ink-3">
              You are talking to: {scenario.role}
            </p>
          </div>
          <span className="text-caption text-ink-3 tabular shrink-0">{formatDuration(elapsed * 1000)}</span>
          <Button variant="secondary" size="sm" onClick={() => setConfirmEnd(true)} className="shrink-0">
            End
          </Button>
        </div>
        <div className="h-0.5 bg-[var(--surface-2)]">
          <motion.div
            className="h-full bg-[var(--primary)]"
            animate={{ width: `${Math.min(100, (learnerTurns / (scenario.beats.length + 1)) * 100)}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
      </header>

      <main ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[46rem] px-4 sm:px-6 py-5">
          <Card tone="quiet" className="p-4 mb-5">
            <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-1.5">The situation</p>
            <p className="text-body text-ink text-pretty">{scenario.situation}</p>
            <p className="text-caption text-ink-2 mt-2 text-pretty">
              <strong className="font-medium text-ink">Objective:</strong> {scenario.objective}
            </p>
          </Card>

          <ul className="space-y-3 list-none p-0 m-0">
            <AnimatePresence initial={false}>
              {convo.turns.map((t) => (
                <motion.li
                  key={t.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                  className={cn('flex', t.role === 'learner' ? 'justify-end' : 'justify-start')}
                >
                  <div
                    className={cn(
                      'max-w-[85%] sm:max-w-[75%] rounded-[var(--radius-md)] px-4 py-3',
                      t.role === 'learner'
                        ? 'bg-[var(--primary)] text-white'
                        : 'bg-[var(--surface)] border border-[var(--border)] text-ink',
                    )}
                  >
                    <p className="text-body-lg learner-text">{t.text}</p>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
            {thinking && (
              <motion.li initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
                <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5">
                  <span className="flex gap-1" aria-label="Coach is replying">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="size-1.5 rounded-full bg-[var(--ink-3)] motion-safe:animate-pulse"
                        style={{ animationDelay: `${i * 160}ms` }}
                      />
                    ))}
                  </span>
                </div>
              </motion.li>
            )}
          </ul>

          {learnerTurns === 0 && (
            <p className="text-caption text-ink-3 mt-5 text-center text-pretty">
              I will not interrupt to correct you. Say it however it comes out — the feedback comes
              at the end.
            </p>
          )}
        </div>
      </main>

      <div className="sticky bottom-0 border-t border-[var(--border)] bg-[var(--surface)] safe-b">
        <div className="mx-auto max-w-[46rem] px-4 sm:px-6 py-3">
          {micError && <p className="text-caption text-[var(--warn)] mb-2">{micError}</p>}
          {interim && <p className="text-caption text-ink-3 mb-2 italic">{interim}</p>}
          <div className="flex items-end gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={1}
              placeholder={recording ? 'Listening…' : 'Type your reply'}
              aria-label="Your reply"
              className="flex-1 resize-none bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] px-3.5 py-2.5 text-body-lg text-ink placeholder:text-ink-3 min-h-11 max-h-32 learner-text focus:bg-[var(--surface)]"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send(input)
                }
              }}
              onInput={(e) => {
                const el = e.currentTarget
                el.style.height = 'auto'
                el.style.height = `${Math.min(el.scrollHeight, 128)}px`
              }}
            />
            {speechSupport.recognition && (
              <button
                onClick={toggleRecording}
                aria-label={recording ? 'Stop and send' : 'Speak your reply'}
                className={cn(
                  'grid place-items-center size-11 shrink-0 rounded-full transition-colors',
                  recording ? 'bg-[var(--critical)] text-white' : 'bg-[var(--surface-2)] text-ink-2 hover:text-ink',
                )}
              >
                {recording ? <Square size={16} fill="currentColor" /> : <Mic size={18} strokeWidth={1.75} />}
              </button>
            )}
            <button
              onClick={() => send(input)}
              disabled={wordCount(input) < 2 || thinking}
              aria-label="Send"
              className="grid place-items-center size-11 shrink-0 rounded-full bg-[var(--primary)] text-white disabled:opacity-40 hover:bg-[var(--primary-hover)] transition-colors"
            >
              <Send size={17} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      <Sheet
        open={confirmEnd}
        onClose={() => setConfirmEnd(false)}
        title="End the conversation?"
        description="I will put together your feedback from what you said."
        footer={
          <div className="flex gap-2">
            <Button variant="ghost" full onClick={() => setConfirmEnd(false)}>Keep talking</Button>
            <Button full onClick={end} disabled={learnerTurns === 0}>
              End and see feedback
            </Button>
          </div>
        }
      >
        <p className="text-body text-ink-2">
          {learnerTurns === 0
            ? 'Say at least one thing first — I have nothing to give feedback on yet.'
            : `${learnerTurns} ${learnerTurns === 1 ? 'turn' : 'turns'} so far. I have been tracking quietly the whole time.`}
        </p>
      </Sheet>
    </div>
  )
}
