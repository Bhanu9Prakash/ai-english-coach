/**
 * RemoteProvider — scaffolded, off by default.
 *
 * Enabled by setting VITE_AI_ENDPOINT. It speaks the same interface as the
 * local provider and falls back to it on any failure, so enabling a hosted
 * model can only add quality, never take the product down.
 *
 * The endpoint is expected to accept `{ task, payload }` and return the same
 * shapes the local provider produces. Keeping the contract identical is what
 * makes the two interchangeable.
 */
import { localProvider } from './local'
import { AiError, withRecovery, type AiProvider } from './provider'

const ENDPOINT = import.meta.env.VITE_AI_ENDPOINT as string | undefined

async function call<T>(task: string, payload: unknown): Promise<T> {
  if (!ENDPOINT) throw new AiError('No remote endpoint configured.', 'invalid', false)
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ task, payload }),
  })
  if (!res.ok) throw new AiError(`Remote analysis failed (${res.status}).`, 'network')
  return (await res.json()) as T
}

/** Wraps the remote call so any failure degrades to the local analyzer. */
function withFallback<A extends unknown[], R>(
  task: string,
  local: (...args: A) => Promise<R>,
): (...args: A) => Promise<R> {
  return async (...args: A) => {
    try {
      return await withRecovery(() => call<R>(task, args[0]))
    } catch {
      return local(...args)
    }
  }
}

export const remoteProvider: AiProvider = {
  id: 'remote',
  label: 'Hosted model',
  analyze: withFallback('analyze', localProvider.analyze),
  rewrite: withFallback('rewrite', localProvider.rewrite),
  converse: withFallback('converse', localProvider.converse),
  explain: withFallback('explain', localProvider.explain),
}
