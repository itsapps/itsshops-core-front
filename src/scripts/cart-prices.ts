import type { CartPrices } from '../types/data.js'
import type { CartItem } from './cart-store.js'
import { calendarDay } from '../shared/dates.js'

/** variantId → current unit price (cents), only for lines that show a discount. */
export type DisplayPrices = Map<string, number>

let pending: Promise<CartPrices | null> | null = null

/**
 * Fetch the build's price map (`/cart-prices.json`) once per page. Any failure (network, non-OK,
 * malformed JSON) → `null`: the drawer shows regular prices.
 */
export function loadCartPrices(url: string): Promise<CartPrices | null> {
  pending ??= fetch(url)
    .then(res => (res.ok ? res.json() : null))
    .then((data: unknown) => {
      const map = data as CartPrices | null
      return map && typeof map.variants === 'object' && map.variants !== null ? map : null
    })
    .catch((err: unknown) => {
      console.warn('[itsshops] cart prices unavailable', err)
      return null
    })
  return pending
}

/** variantId → product page URL in `locale` (the page's), from the build's map. */
export function cartUrls(map: CartPrices | null, locale: string): Record<string, string> {
  const urls: Record<string, string> = {}
  for (const [id, byLocale] of Object.entries(map?.urls ?? {})) {
    const url = byLocale?.[locale]
    if (url) urls[id] = url
  }
  return urls
}

/** Test hook: forget the memoized fetch. */
export function resetCartPrices(): void {
  pending = null
}

/**
 * The current unit price per cart line: an entry applies while it belongs to the line's regular
 * price (a stale cart shows regular until checkout syncs it) and its `validTo` (shop day) hasn't
 * passed — an expired entry drops to regular at the shop's midnight, before the boundary rebuild.
 */
export function displayPrices(map: CartPrices | null, cart: CartItem[], now = new Date()): DisplayPrices {
  const prices: DisplayPrices = new Map()
  if (!map) return prices
  const today = calendarDay(now, map.timeZone)
  for (const item of cart) {
    const entry = map.variants[item.id]
    if (!entry || entry.price !== item.price) continue
    if (entry.validTo && entry.validTo < today) continue
    prices.set(item.id, entry.current)
  }
  return prices
}
