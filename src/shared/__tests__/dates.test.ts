import { describe, expect, it, vi } from 'vitest'
import { addDays, calendarDay, resolveTimeZone, toShopDay } from '../dates.js'

const TZ = 'Europe/Vienna'

describe('calendarDay', () => {
  it('the day in the shop zone, not UTC', () => {
    expect(calendarDay(new Date('2026-11-29T22:59:00Z'), TZ)).toBe('2026-11-29')
    expect(calendarDay(new Date('2026-11-29T23:00:00Z'), TZ)).toBe('2026-11-30')
    // CEST (UTC+2)
    expect(calendarDay(new Date('2026-06-30T21:59:00Z'), TZ)).toBe('2026-06-30')
    expect(calendarDay(new Date('2026-06-30T22:00:00Z'), TZ)).toBe('2026-07-01')
  })
})

describe('addDays', () => {
  it('across month and year ends', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
  })
})

describe('toShopDay', () => {
  it('date-only as is; a legacy datetime → its shop day', () => {
    expect(toShopDay('2026-11-30', TZ)).toBe('2026-11-30')
    expect(toShopDay('2026-10-21T22:00:00Z', TZ)).toBe('2026-10-22')
    expect(toShopDay('2026-11-30T22:59:00.000Z', TZ)).toBe('2026-11-30')
  })
})

describe('resolveTimeZone', () => {
  it('valid zone as is; unset → Vienna; invalid → Vienna + one warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveTimeZone('America/New_York')).toBe('America/New_York')
    expect(resolveTimeZone(undefined)).toBe(TZ)
    expect(resolveTimeZone('Not/AZone')).toBe(TZ)
    expect(resolveTimeZone('Not/AZone')).toBe(TZ)
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })
})
