import type { ThemePref } from '@/types/model'
import { THEME_KEY } from '@/store/persist'

export function applyTheme(pref: ThemePref): void {
  const dark = pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  const meta = document.querySelector('meta[name="theme-color"]:not([media])')
  if (meta) meta.setAttribute('content', dark ? '#08071b' : '#fbfbfe')
  try { localStorage.setItem(THEME_KEY, pref) } catch { /* non-fatal */ }
}

/** Keeps "system" live — the OS can change theme while the app is open. */
export function watchSystemTheme(getPref: () => ThemePref): () => void {
  const mq = matchMedia('(prefers-color-scheme: dark)')
  const handler = () => { if (getPref() === 'system') applyTheme('system') }
  mq.addEventListener('change', handler)
  return () => mq.removeEventListener('change', handler)
}
