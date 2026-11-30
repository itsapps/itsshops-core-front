/**
 * Daily rebuild on discount boundary days: product pages show automatic price discounts as
 * built, so a discount that starts today or ended yesterday (whole days in the shop zone) needs a
 * fresh build. Triggers the site's build hook only then. Netlify queues a hook build behind a
 * running one, and the queued build reads the data when it starts — so posting is always
 * correct (worst case one extra build). Display only: checkout evaluates every discount live.
 *
 * Env: `NETLIFY_BUILD_HOOK` (Functions scope; this site's build hook URL — a hook can only start
 * this site's build, unlike an account-wide token), `SHOP_TIMEZONE` (default Europe/Vienna).
 * Without a hook: warning, 200.
 *
 * Netlify runs scheduled functions on a project's published production deploy only (a staging
 * site that is its own project runs them too), and cron is **UTC**:
 * '5 23 * * *' = 00:05 CET / 01:05 CEST, both after Vienna midnight. A shop in another time
 * zone sets a schedule just after its own midnight.
 *
 * Usage in customer project (netlify/functions/discount_rebuild.mts):
 *
 *   import type { Config } from '@netlify/functions'
 *   import { createDiscountRebuildHandler } from '@itsapps/itsshops-core-front/functions/discount-rebuild'
 *   export const config: Config = { schedule: '5 23 * * *' }
 *   export default createDiscountRebuildHandler()
 */
import { log } from '../utils/logger'
import { fetchDatedAutomaticDiscounts } from '../services/sanity'
import { shopTimeZone } from '../utils/i18n'
import { addDays, calendarDay, toShopDay } from '../../shared/dates'

/** Whether a period starts today or ended yesterday (shop days; legacy datetimes too). */
export function isBoundaryDay(
  discounts: { validFrom?: string | null; validTo?: string | null }[],
  today: string,
  timeZone: string,
): boolean {
  const yesterday = addDays(today, -1)
  return discounts.some(d =>
    (d.validFrom && toShopDay(d.validFrom, timeZone) === today)
    || (d.validTo && toShopDay(d.validTo, timeZone) === yesterday))
}

export function createDiscountRebuildHandler() {
  return async (): Promise<Response> => {
    const timeZone = shopTimeZone()
    const today = calendarDay(new Date(), timeZone)
    try {
      const discounts = await fetchDatedAutomaticDiscounts()
      if (!isBoundaryDay(discounts, today, timeZone)) {
        log.info('Discount rebuild: no period starts or ends today', { today })
        return new Response(null, { status: 200 })
      }
      const hook = process.env.NETLIFY_BUILD_HOOK
      if (!hook) {
        log.warn('Discount rebuild: a discount period changes today but NETLIFY_BUILD_HOOK is not set', { today })
        return new Response(null, { status: 200 })
      }
      const url = new URL(hook)
      url.searchParams.set('trigger_title', 'Discount period')
      const res = await fetch(url, { method: 'POST' })
      if (!res.ok) throw new Error(`build hook responded ${res.status}`)
      log.info('Discount rebuild triggered', { today })
      return new Response(null, { status: 200 })
    } catch (err) {
      log.error('Discount rebuild failed', { today, error: err instanceof Error ? err.message : String(err) })
      return new Response(null, { status: 500 })
    }
  }
}
