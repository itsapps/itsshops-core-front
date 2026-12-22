/**
 * Daily rebuild on boundary days: a page that shows dated content as built (a discount, an offer,
 * an event) needs a fresh build on the day a period starts and on the day after it ended (whole
 * days in the shop zone). Triggers the site's build hook only then. Netlify queues a hook build
 * behind a running one, and the queued build reads the data when it starts — so posting is always
 * correct (worst case one extra build).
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
 * Automatic discounts have their own ready-made handler: `discount-rebuild`.
 *
 * Usage in customer project (netlify/functions/event_rebuild.mts):
 *
 *   import type { Config } from '@netlify/functions'
 *   import { createDatedRebuildHandler } from '@itsapps/itsshops-core-front/functions/dated-rebuild'
 *   import { sanityClient } from '@itsapps/itsshops-core-front/functions/utils'
 *   export const config: Config = { schedule: '5 23 * * *' }
 *   export default createDatedRebuildHandler({
 *     title: 'Event period',
 *     fetchPeriods: () => sanityClient.fetch(
 *       `*[_type == "event" && (defined(start) || defined(end))]{ "validFrom": start, "validTo": end }`,
 *     ),
 *   })
 */
import { log } from '../utils/logger'
import { shopTimeZone } from '../utils/i18n'
import { addDays, calendarDay, toShopDay } from '../../shared/dates'

/** First and last day (`YYYY-MM-DD`, both inclusive; a datetime counts as its shop day). */
export type DatedPeriod = { validFrom?: string | null; validTo?: string | null }

export type DatedRebuildOptions = {
  /** The periods to check. Runs on every call; fetch published documents only. */
  fetchPeriods: () => Promise<DatedPeriod[]>
  /** Names the build in Netlify's deploy list (`trigger_title`) and the log lines. */
  title: string
}

/** Whether a period starts today or ended yesterday (shop days; datetimes too). */
export function isBoundaryDay(periods: DatedPeriod[], today: string, timeZone: string): boolean {
  const yesterday = addDays(today, -1)
  return periods.some(p =>
    (p.validFrom && toShopDay(p.validFrom, timeZone) === today)
    || (p.validTo && toShopDay(p.validTo, timeZone) === yesterday))
}

async function postBuildHook(hook: string, title: string): Promise<void> {
  const url = new URL(hook)
  url.searchParams.set('trigger_title', title)
  const res = await fetch(url, { method: 'POST' })
  if (!res.ok) throw new Error(`build hook responded ${res.status}`)
}

export function createDatedRebuildHandler({ fetchPeriods, title }: DatedRebuildOptions) {
  return async (): Promise<Response> => {
    const timeZone = shopTimeZone()
    const today = calendarDay(new Date(), timeZone)
    try {
      const periods = await fetchPeriods()
      if (!isBoundaryDay(periods, today, timeZone)) {
        log.info('Dated rebuild: no period starts or ends today', { title, today })
        return new Response(null, { status: 200 })
      }
      const hook = process.env.NETLIFY_BUILD_HOOK
      if (!hook) {
        log.warn('Dated rebuild: a period changes today but NETLIFY_BUILD_HOOK is not set', { title, today })
        return new Response(null, { status: 200 })
      }
      await postBuildHook(hook, title)
      log.info('Dated rebuild triggered', { title, today })
      return new Response(null, { status: 200 })
    } catch (err) {
      log.error('Dated rebuild failed', { title, today, error: err instanceof Error ? err.message : String(err) })
      return new Response(null, { status: 500 })
    }
  }
}
