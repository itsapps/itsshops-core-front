// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { cartUrls, displayPrices, loadCartPrices, resetCartPrices } from '../cart-prices.js'
import { getCart, getDisplayTotal, getTotal, refreshUrls, type CartItem } from '../cart-store.js'
import type { CartPrices } from '../../types/data.js'

const CART_KEY = `itsshops_cart_${location.host}`
const item = (id: string, over: Partial<CartItem> = {}): CartItem => ({
  id, title: id, price: 1000, quantity: 1, imageUrl: '', url: '#', ...over,
})
const map = (variants: CartPrices['variants'], timeZone = 'Europe/Vienna', urls: CartPrices['urls'] = {}): CartPrices => ({ timeZone, variants, urls })

describe('displayPrices', () => {
  const NOW = new Date('2026-12-10T12:00:00Z')

  it('entry applied; missing entry → no price', () => {
    const prices = displayPrices(map({ a: { price: 1000, current: 800, validTo: null } }), [item('a'), item('b')], NOW)
    expect([...prices]).toEqual([['a', 800]])
  })

  it('a stale cart line (other regular price) shows regular', () => {
    const prices = displayPrices(map({ a: { price: 1200, current: 960, validTo: null } }), [item('a')], NOW)
    expect(prices.size).toBe(0)
  })

  it('validTo by shop day: still today in Vienna, expired from the shop midnight on', () => {
    const m = map({ a: { price: 1000, current: 800, validTo: '2026-12-10' } })
    // 2026-12-10 23:30 UTC = 2026-12-11 00:30 in Vienna → expired there, still the 10th in UTC.
    const late = new Date('2026-12-10T23:30:00Z')
    expect(displayPrices(m, [item('a')], new Date('2026-12-10T22:30:00Z')).get('a')).toBe(800)
    expect(displayPrices(m, [item('a')], late).get('a')).toBeUndefined()
    expect(displayPrices({ ...m, timeZone: 'UTC' }, [item('a')], late).get('a')).toBe(800)
  })

  it('null map → regular', () => {
    expect(displayPrices(null, [item('a')]).size).toBe(0)
  })
})

describe('getDisplayTotal', () => {
  beforeEach(() => localStorage.clear())

  it('current where set, regular elsewhere; getTotal stays regular', () => {
    localStorage.setItem(CART_KEY, JSON.stringify([item('a', { quantity: 2 }), item('b')]))
    expect(getDisplayTotal(new Map([['a', 800]]))).toBe(2600)
    expect(getTotal()).toBe(3000)
  })
})

describe('loadCartPrices', () => {
  beforeEach(() => {
    resetCartPrices()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  const respond = (body: unknown, ok = true) =>
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => body })))

  it('returns the map; memoized (one fetch per page)', async () => {
    respond(map({ a: { price: 1000, current: 800, validTo: null } }))
    const first = await loadCartPrices('/cart-prices.json')
    await loadCartPrices('/cart-prices.json')
    expect(first?.variants.a.current).toBe(800)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('404 → null', async () => {
    respond({}, false)
    expect(await loadCartPrices('/cart-prices.json')).toBeNull()
  })

  it('JSON without variants → null', async () => {
    respond({ foo: 1 })
    expect(await loadCartPrices('/cart-prices.json')).toBeNull()
  })

  it('bad JSON / network error → null', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => { throw new SyntaxError('bad') } })))
    expect(await loadCartPrices('/cart-prices.json')).toBeNull()
    resetCartPrices()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    expect(await loadCartPrices('/cart-prices.json')).toBeNull()
  })
})

describe('cart line URLs', () => {
  beforeEach(() => localStorage.clear())

  it('cartUrls picks the page locale', () => {
    const m = map({}, 'UTC', { a: { de: '/de/produkte/a-neu/', en: '/en/products/a-new/' }, b: { de: '/de/produkte/b/' } })
    expect(cartUrls(m, 'en')).toEqual({ a: '/en/products/a-new/' })
    expect(cartUrls(null, 'de')).toEqual({})
  })

  it('refreshUrls replaces stale URLs, keeps lines without an entry, saves only on a change', () => {
    localStorage.setItem(CART_KEY, JSON.stringify([item('a', { url: '/de/produkte/a/' }), item('b', { url: '/de/produkte/b/' })]))
    const updated = vi.fn()
    document.addEventListener('cart:updated', updated)
    refreshUrls({ a: '/de/produkte/a-neu/' })
    expect(getCart().map((i) => i.url)).toEqual(['/de/produkte/a-neu/', '/de/produkte/b/'])
    refreshUrls({ a: '/de/produkte/a-neu/' })
    expect(updated).toHaveBeenCalledTimes(1)
    document.removeEventListener('cart:updated', updated)
  })
})
