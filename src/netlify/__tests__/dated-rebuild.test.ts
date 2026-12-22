import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('../utils/logger', () => ({ log: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() } }))

import { createDatedRebuildHandler, isBoundaryDay, type DatedPeriod } from '../functions/dated-rebuild'
import { log } from '../utils/logger'

const HOOK = 'https://api.netlify.com/build_hooks/abc'
const fetchPeriods = vi.fn<() => Promise<DatedPeriod[]>>()
const handler = createDatedRebuildHandler({ fetchPeriods, title: 'Event period' })

describe('isBoundaryDay', () => {
  it('any period may be the one; missing bounds are ignored', () => {
    const periods = [{ validFrom: null, validTo: null }, {}, { validFrom: '2026-01-01' }]
    expect(isBoundaryDay(periods, '2026-01-01', 'Europe/Vienna')).toBe(true)
    expect(isBoundaryDay(periods, '2026-01-02', 'Europe/Vienna')).toBe(false)
  })

  it('end yesterday across the year', () => {
    expect(isBoundaryDay([{ validTo: '2026-12-31' }], '2027-01-01', 'Europe/Vienna')).toBe(true)
  })
})

describe('dated-rebuild', () => {
  const post = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    fetchPeriods.mockReset()
    post.mockReset().mockResolvedValue(new Response(null, { status: 200 }))
    vi.stubGlobal('fetch', post)
    vi.stubEnv('NETLIFY_BUILD_HOOK', HOOK)
    vi.stubEnv('SHOP_TIMEZONE', '')
    vi.useFakeTimers()
    // 00:05 Vienna on 2026-12-01 (cron 23:05 UTC)
    vi.setSystemTime(new Date('2026-11-30T23:05:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it.each([
    ['first day', { validFrom: '2026-12-01' }],
    ['day after the last', { validTo: '2026-11-30' }],
  ])('%s → posts the hook with the title', async (_name, period) => {
    fetchPeriods.mockResolvedValue([period])
    expect((await handler()).status).toBe(200)
    expect(post).toHaveBeenCalledTimes(1)
    const [url, init] = post.mock.calls[0]
    expect(String(url)).toBe(`${HOOK}?trigger_title=Event+period`)
    expect(init).toEqual({ method: 'POST' })
    expect(log.info).toHaveBeenCalledWith(expect.any(String), { title: 'Event period', today: '2026-12-01' })
  })

  it.each([
    ['day before the first', { validFrom: '2026-12-02' }],
    ['last day', { validTo: '2026-12-01' }],
    ['running', { validFrom: '2026-11-01', validTo: '2026-12-24' }],
  ])('%s → no build', async (_name, period) => {
    fetchPeriods.mockResolvedValue([period])
    expect((await handler()).status).toBe(200)
    expect(post).not.toHaveBeenCalled()
  })

  it('"today" is the day in SHOP_TIMEZONE', async () => {
    vi.stubEnv('SHOP_TIMEZONE', 'America/New_York') // still 2026-11-30 there
    fetchPeriods.mockResolvedValue([{ validFrom: '2026-12-01' }])
    await handler()
    expect(post).not.toHaveBeenCalled()
    fetchPeriods.mockResolvedValue([{ validFrom: '2026-11-30' }])
    await handler()
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('no hook → warning and 200, only when a build was due', async () => {
    vi.stubEnv('NETLIFY_BUILD_HOOK', '')
    fetchPeriods.mockResolvedValue([])
    expect((await handler()).status).toBe(200)
    expect(log.warn).not.toHaveBeenCalled()
    fetchPeriods.mockResolvedValue([{ validFrom: '2026-12-01' }])
    expect((await handler()).status).toBe(200)
    expect(log.warn).toHaveBeenCalledTimes(1)
    expect(post).not.toHaveBeenCalled()
  })

  it('500 when the query, the hook request or the hook itself fails', async () => {
    fetchPeriods.mockRejectedValueOnce(new Error('sanity down'))
    expect((await handler()).status).toBe(500)
    fetchPeriods.mockResolvedValue([{ validFrom: '2026-12-01' }])
    post.mockRejectedValueOnce(new Error('network'))
    expect((await handler()).status).toBe(500)
    post.mockResolvedValueOnce(new Response(null, { status: 404 }))
    expect((await handler()).status).toBe(500)
    expect(log.error).toHaveBeenCalledTimes(3)
  })
})
