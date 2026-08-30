/**
 * Persistence.
 *
 * One versioned document per user, plus a migration chain, so a released build
 * can evolve the model without wiping a learner's history — which is the one
 * thing this product genuinely cannot afford to lose.
 */
import type { LucidState } from '@/types/model'

export const SCHEMA_VERSION = 1
const KEY_PREFIX = 'lucid.state'
export const ACCOUNTS_KEY = 'lucid.accounts'
export const SESSION_KEY = 'lucid.session'
export const THEME_KEY = 'lucid.theme'
export const DRAFT_KEY = 'lucid.draft'

export function stateKey(userId: string): string {
  return `${KEY_PREFIX}.${userId}`
}

type Migration = (state: any) => any

/** Add a migration per schema bump. Never mutate history in a migration. */
const MIGRATIONS: Record<number, Migration> = {
  // 0 -> 1: initial schema.
  0: (s) => ({ ...s, schemaVersion: 1 }),
}

export function migrate(raw: any): LucidState | null {
  if (!raw || typeof raw !== 'object') return null
  let state = raw
  let version = Number(state.schemaVersion ?? 0)
  while (version < SCHEMA_VERSION) {
    const migration = MIGRATIONS[version]
    if (!migration) break
    state = migration(state)
    version = Number(state.schemaVersion ?? version + 1)
  }
  return state as LucidState
}

export type SaveOutcome = { ok: true } | { ok: false; reason: 'quota' | 'unavailable' }

export function saveState(userId: string, state: LucidState): SaveOutcome {
  try {
    localStorage.setItem(stateKey(userId), JSON.stringify(state))
    return { ok: true }
  } catch (err) {
    const quota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED')
    return { ok: false, reason: quota ? 'quota' : 'unavailable' }
  }
}

export function loadState(userId: string): LucidState | null {
  try {
    const raw = localStorage.getItem(stateKey(userId))
    if (!raw) return null
    return migrate(JSON.parse(raw))
  } catch {
    return null
  }
}

export function clearState(userId: string): void {
  try { localStorage.removeItem(stateKey(userId)) } catch { /* nothing to clear */ }
}

/* --------------------------------------------------------------- accounts - */

export interface StoredAccount {
  id: string
  name: string
  email: string
  createdAt: string
}

export function loadAccounts(): StoredAccount[] {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? '[]')
  } catch {
    return []
  }
}

export function saveAccounts(accounts: StoredAccount[]): void {
  try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts)) } catch { /* non-fatal */ }
}

export function currentSession(): string | null {
  try { return localStorage.getItem(SESSION_KEY) } catch { return null }
}

export function setSession(userId: string | null): void {
  try {
    if (userId) localStorage.setItem(SESSION_KEY, userId)
    else localStorage.removeItem(SESSION_KEY)
  } catch { /* non-fatal */ }
}

/* ----------------------------------------------------------------- drafts - */

/**
 * In-progress exercise input is mirrored on every change, so a refresh or a
 * crash mid-exercise never costs the learner their answer.
 */
export function saveDraft(key: string, value: string): void {
  try { sessionStorage.setItem(`${DRAFT_KEY}.${key}`, value) } catch { /* non-fatal */ }
}

export function loadDraft(key: string): string {
  try { return sessionStorage.getItem(`${DRAFT_KEY}.${key}`) ?? '' } catch { return '' }
}

export function clearDraft(key: string): void {
  try { sessionStorage.removeItem(`${DRAFT_KEY}.${key}`) } catch { /* non-fatal */ }
}
