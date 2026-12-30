// Dates are plain "YYYY-MM-DD" text, so a day never shifts with the time zone.

export function today(): string {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`)
const DAY = 86_400_000

export function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = toUtc(value)
  // Rejects dates like 2026-02-31, which would roll over to March.
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
}

export const addDays = (date: string, days: number) => new Date(toUtc(date) + days * DAY).toISOString().slice(0, 10)

export const daysBetween = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / DAY)

/** The Monday of the week that `date` is in. */
export function weekStart(date: string): string {
  const weekday = new Date(toUtc(date)).getUTCDay()
  return addDays(date, -((weekday + 6) % 7))
}

export function showDate(date: string, withYear = false): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(withYear && { year: 'numeric' }),
    timeZone: 'UTC',
  }).format(toUtc(date))
}

export const monthStart = (date: string) => `${date.slice(0, 7)}-01`

/** Moves a first-of-the-month date by whole months. */
export function addMonths(start: string, months: number): string {
  const date = new Date(toUtc(start))
  date.setUTCMonth(date.getUTCMonth() + months)
  return date.toISOString().slice(0, 10)
}

/** Every day on a calendar page: full weeks, Sunday to Saturday, that cover the month. */
export function calendarDays(start: string): string[] {
  const before = new Date(toUtc(start)).getUTCDay()
  const inMonth = daysBetween(start, addMonths(start, 1))
  const cells = Math.ceil((before + inMonth) / 7) * 7
  return Array.from({ length: cells }, (_, index) => addDays(start, index - before))
}

/** The financial year runs from April to March: a date in May 2026 gives "26-27". */
export function financialYear(date: string): string {
  const year = Number(date.slice(0, 4)) - (date.slice(5, 7) < '04' ? 1 : 0)
  return `${String(year).slice(2)}-${String(year + 1).slice(2)}`
}

export const numbers = (date: string) => date.split('-').reverse().join('/') // 30/12/2026
