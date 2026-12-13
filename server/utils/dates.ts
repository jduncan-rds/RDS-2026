/**
 * Calendar-day helpers for the admin dashboard. Everything is keyed by a
 * 'YYYY-MM-DD' string in the dashboard's time zone, so "today" means today
 * where the business is, not in UTC (Vercel's clock).
 */

/** 'YYYY-MM-DD' for the given instant, in `timeZone`. */
export function dayKey(date: Date, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

/**
 * Shift a 'YYYY-MM-DD' key by whole days. Pure calendar arithmetic (anchored
 * at UTC noon), so DST transitions can't skip or repeat a day.
 */
export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const dt = new Date(Date.UTC(y!, m! - 1, d! + days, 12))
  return dt.toISOString().slice(0, 10)
}

/** Day of week (0 = Sunday) for a 'YYYY-MM-DD' key. */
export function weekday(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y!, m! - 1, d!, 12)).getUTCDay()
}
