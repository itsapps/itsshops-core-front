// Calendar-day helpers in the shop's time zone. Browser-safe (no `process.env`): the time zone
// is a parameter. Used by the discount pipeline (date-only periods), pickup deadlines, the
// build (`config.shopTimeZone`) and the `dated-rebuild` / `discount-rebuild` functions.

export const DEFAULT_SHOP_TIMEZONE = 'Europe/Vienna'
const warnedTimeZones = new Set<string>()

/**
 * A valid IANA time zone, else `Europe/Vienna`. An invalid value logs a warning once (never
 * fails a build or a mail).
 */
export function resolveTimeZone(value: string | null | undefined): string {
  if (!value) return DEFAULT_SHOP_TIMEZONE
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return value
  } catch {
    if (!warnedTimeZones.has(value)) {
      warnedTimeZones.add(value)
      console.warn(`[itsshops] Invalid SHOP_TIMEZONE "${value}", using "${DEFAULT_SHOP_TIMEZONE}"`)
    }
    return DEFAULT_SHOP_TIMEZONE
  }
}

/** Y-M-D of `date` in `timeZone`. */
export function calendarDate(date: Date, timeZone: string): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value)
  return { y: get('year'), m: get('month'), d: get('day') }
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0')
const formatDay = (y: number, m: number, d: number) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`

/** `date` as `YYYY-MM-DD` in `timeZone`. */
export function calendarDay(date: Date, timeZone: string): string {
  const { y, m, d } = calendarDate(date, timeZone)
  return formatDay(y, m, d)
}

/** `YYYY-MM-DD` plus `n` days (negative = back), across month and year ends. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + n))
  return formatDay(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

/**
 * A period bound as a shop day: a date-only `YYYY-MM-DD` as is; a legacy datetime (before
 * `migrate-pricing`) → its calendar day in `timeZone`.
 */
export function toShopDay(value: string, timeZone: string): string {
  return DATE_ONLY.test(value) ? value : calendarDay(new Date(value), timeZone)
}
