/**
 * Speech: transcription (Web Speech API) and audio capture (MediaRecorder).
 *
 * Both are feature-detected and both are optional. Every speaking exercise in
 * the product has an equal-standing typed path, so the whole app works with no
 * microphone, no permission, and no browser support.
 */

type SpeechRecognitionLike = {
  continuous: boolean
  interimResults: boolean
  lang: string
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: any) => void) | null
  onerror: ((e: any) => void) | null
  onend: (() => void) | null
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null
  const w = window as any
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const speechSupport = {
  get recognition() {
    return getRecognitionCtor() !== null
  },
  get recording() {
    return typeof window !== 'undefined' && typeof window.MediaRecorder !== 'undefined' && !!navigator.mediaDevices
  },
  get synthesis() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window
  },
}

export type SpeechErrorKind = 'permission' | 'unsupported' | 'no-speech' | 'network' | 'unknown'

export interface SpeechSessionHandlers {
  onTranscript?: (full: string, interim: string) => void
  onError?: (kind: SpeechErrorKind, message: string) => void
  onEnd?: (result: { transcript: string; durationMs: number; audio: Blob | null }) => void
  /** Live input level 0–1, for the mic visualiser. */
  onLevel?: (level: number) => void
}

export interface SpeechSession {
  stop: () => void
  cancel: () => void
}

export async function startSpeechSession(handlers: SpeechSessionHandlers): Promise<SpeechSession> {
  const started = Date.now()
  let finalText = ''
  let stopped = false

  let stream: MediaStream | null = null
  let recorder: MediaRecorder | null = null
  let audioCtx: AudioContext | null = null
  let rafId = 0
  const chunks: BlobPart[] = []

  const Ctor = getRecognitionCtor()
  let recognition: SpeechRecognitionLike | null = null

  const cleanup = () => {
    cancelAnimationFrame(rafId)
    audioCtx?.close().catch(() => {})
    stream?.getTracks().forEach((t) => t.stop())
    try { recognition?.abort() } catch { /* already stopped */ }
  }

  const finish = async () => {
    if (stopped) return
    stopped = true
    const audio = await new Promise<Blob | null>((resolve) => {
      if (!recorder || recorder.state === 'inactive') return resolve(chunks.length ? new Blob(chunks, { type: 'audio/webm' }) : null)
      recorder.onstop = () => resolve(chunks.length ? new Blob(chunks, { type: 'audio/webm' }) : null)
      try { recorder.stop() } catch { resolve(null) }
    })
    cleanup()
    handlers.onEnd?.({ transcript: finalText.trim(), durationMs: Date.now() - started, audio })
  }

  // Audio capture and the level meter are best-effort — transcription can work
  // without them, and typing works without either.
  if (speechSupport.recording) {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      recorder = new MediaRecorder(stream)
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
      recorder.start()

      if (handlers.onLevel) {
        audioCtx = new AudioContext()
        const source = audioCtx.createMediaStreamSource(stream)
        const analyser = audioCtx.createAnalyser()
        analyser.fftSize = 512
        source.connect(analyser)
        const data = new Uint8Array(analyser.frequencyBinCount)
        const tick = () => {
          analyser.getByteTimeDomainData(data)
          let sum = 0
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128
            sum += v * v
          }
          handlers.onLevel!(Math.min(1, Math.sqrt(sum / data.length) * 3.2))
          rafId = requestAnimationFrame(tick)
        }
        rafId = requestAnimationFrame(tick)
      }
    } catch (err) {
      const name = (err as DOMException)?.name
      handlers.onError?.(
        name === 'NotAllowedError' ? 'permission' : 'unknown',
        name === 'NotAllowedError'
          ? 'Microphone access was blocked. You can type your answer instead — it counts exactly the same.'
          : 'We could not reach your microphone. Typing works just as well here.',
      )
    }
  }

  if (Ctor) {
    recognition = new Ctor()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-US'
    recognition.onresult = (e: any) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) finalText += r[0].transcript + ' '
        else interim += r[0].transcript
      }
      handlers.onTranscript?.(finalText.trim(), interim)
    }
    recognition.onerror = (e: any) => {
      const kind: SpeechErrorKind =
        e.error === 'not-allowed' ? 'permission'
        : e.error === 'no-speech' ? 'no-speech'
        : e.error === 'network' ? 'network'
        : 'unknown'
      if (kind !== 'no-speech') {
        handlers.onError?.(kind, messageFor(kind))
      }
    }
    recognition.onend = () => {
      // Chrome ends the session on silence; restart unless we asked it to stop.
      if (!stopped) {
        try { recognition?.start() } catch { /* already restarted */ }
      }
    }
    try {
      recognition.start()
    } catch {
      handlers.onError?.('unknown', messageFor('unknown'))
    }
  } else {
    handlers.onError?.('unsupported', messageFor('unsupported'))
  }

  return {
    stop: () => { void finish() },
    cancel: () => { stopped = true; cleanup() },
  }
}

export function messageFor(kind: SpeechErrorKind): string {
  return {
    permission: 'Microphone access was blocked. You can type your answer instead — it counts exactly the same.',
    unsupported: 'This browser cannot transcribe speech. Record and type, or just type — the exercise works either way.',
    'no-speech': 'We did not pick anything up. Try again, or type it instead.',
    network: 'Speech recognition needs a connection and could not reach it. Typing works offline.',
    unknown: 'Something went wrong with the microphone. Typing works just as well here.',
  }[kind]
}

/** Model pronunciation for shadowing. Optional, like everything voice. */
export function speak(text: string, rate = 0.92): void {
  if (!speechSupport.synthesis) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = rate
  u.lang = 'en-US'
  window.speechSynthesis.speak(u)
}

export function stopSpeaking(): void {
  if (speechSupport.synthesis) window.speechSynthesis.cancel()
}
