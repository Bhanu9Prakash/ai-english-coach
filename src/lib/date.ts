import type { ISODate } from '@/types/model'

export function toISODate(d: Date | string | number): ISODate {
  const date = d instanceof Date ? d : new Date(d)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function today(): ISODate {
  return toISODate(new Date())
}

export function addDays(date: ISODate | Date, n: number): Date {
  const d = date instanceof Date ? new Date(date) : new Date(date + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d
}

export function daysBetween(a: ISODate, b: ISODate): number {
  const d1 = new Date(a + 'T00:00:00').getTime()
  const d2 = new Date(b + 'T00:00:00').getTime()
  return Math.round((d2 - d1) / 86400000)
}

export function startOfWeek(date: ISODate | Date = new Date()): Date {
  const d = date instanceof Date ? new Date(date) : new Date(date + 'T00:00:00')
  const day = (d.getDay() + 6) % 7 // Monday-first
  d.setDate(d.getDate() - day)
  d.setHours(0, 0, 0, 0)
  return d
}

export function formatDate(date: ISODate | string, opts?: Intl.DateTimeFormatOptions): string {
  const d = date.length === 10 ? new Date(date + 'T00:00:00') : new Date(date)
  return d.toLocaleDateString(undefined, opts ?? { month: 'short', day: 'numeric' })
}

export function formatRelative(iso: string): string {
  const then = new Date(iso).getTime()
  const diff = Date.now() - then
  const mins = Math.round(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  if (days < 30) return `${Math.round(days / 7)} weeks ago`
  const months = Math.round(days / 30)
  return months === 1 ? 'last month' : `${months} months ago`
}

export function greeting(d = new Date()): string {
  const h = d.getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export function formatMinutes(mins: number): string {
  if (mins < 60) return `${Math.round(mins)} min`
  const h = Math.floor(mins / 60)
  const m = Math.round(mins % 60)
  return m ? `${h}h ${m}m` : `${h}h`
}

export function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
