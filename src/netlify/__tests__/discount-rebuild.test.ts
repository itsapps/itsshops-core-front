import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('../services/sanity', () => ({ fetchDatedAutomaticDiscounts: vi.fn() }))
vi.mock('../utils/logger', () => ({ log: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() } }))

import { fetchDatedAutomaticDiscounts } from '../services/sanity'
import { createDiscountRebuildHandler, isBoundaryDay } from '../functions/discount-rebuild'
import { log } from '../utils/logger'

const fetchMock = vi.mocked(fetchDatedAutomaticDiscounts)
const handler = createDiscountRebuildHandler()
const TZ = 'Europe/Vienna'

describe('isBoundaryDay', () => {
  it('start today or end yesterday', () => {
    expect(isBoundaryDay([{ validFrom: '2026-12-01' }], '2026-12-01', TZ)).toBe(true)
    expect(isBoundaryDay([{ validTo: '2026-11-30' }], '2026-12-01', TZ)).toBe(true)
    expect(isBoundaryDay([{ validTo: '2026-12-01' }], '2026-12-01', TZ)).toBe(false)
    expect(isBoundaryDay([{ validFrom: '2026-11-30', validTo: '2026-12-24' }], '2026-12-01', TZ)).toBe(false)
    expect(isBoundaryDay([], '2026-12-01', TZ)).toBe(false)
  })
  it('legacy datetimes count as their shop day', () => {
    // 2026-11-30T22:59Z = 23:59 Vienna on the 30th → ended yesterday on the 1st
    expect(isBoundaryDay([{ validTo: '2026-11-30T22:59:00Z' }], '2026-12-01', TZ)).toBe(true)
    // 2026-11-30T23:00Z = 00:00 Vienna on the 1st
    expect(isBoundaryDay([{ validFrom: '2026-11-30T23:00:00Z' }], '2026-12-01', TZ)).toBe(true)
  })
})

describe('discount-rebuild', () => {
  const post = vi.fn()
  beforeEach(() => {
    fetchMock.mockReset()
    post.mockReset().mockResolvedValue(new Response(null, { status: 200 }))
    vi.stubGlobal('fetch', post)
    vi.stubEnv('NETLIFY_BUILD_HOOK', 'https://api.netlify.com/build_hooks/abc')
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

  it('posts the hook on a boundary day', async () => {
    fetchMock.mockResolvedValue([{ validFrom: '2026-12-01', validTo: null }])
    expect((await handler()).status).toBe(200)
    expect(post).toHaveBeenCalledTimes(1)
    const [url, init] = post.mock.calls[0]
    expect(String(url)).toBe('https://api.netlify.com/build_hooks/abc?trigger_title=Discount+period')
    expect(init).toEqual({ method: 'POST' })
  })

  it('no boundary → no build', async () => {
    fetchMock.mockResolvedValue([{ validFrom: '2026-11-20', validTo: '2026-12-24' }])
    expect((await handler()).status).toBe(200)
    expect(post).not.toHaveBeenCalled()
  })

  it('no hook configured → warning, 200', async () => {
    vi.stubEnv('NETLIFY_BUILD_HOOK', '')
    fetchMock.mockResolvedValue([{ validTo: '2026-11-30', validFrom: null }])
    expect((await handler()).status).toBe(200)
    expect(post).not.toHaveBeenCalled()
    expect(log.warn).toHaveBeenCalled()
  })

  it('500 when Sanity or the hook fails', async () => {
    fetchMock.mockRejectedValueOnce(new Error('sanity down'))
    expect((await handler()).status).toBe(500)
    fetchMock.mockResolvedValue([{ validFrom: '2026-12-01', validTo: null }])
    post.mockResolvedValueOnce(new Response(null, { status: 404 }))
    expect((await handler()).status).toBe(500)
  })
})
