/**
 * Daily rebuild on discount boundary days: product pages show automatic price discounts as
 * built, so a discount that starts today or ended yesterday (whole days in the shop zone) needs a
 * fresh build. Display only: checkout evaluates every discount live.
 *
 * `dated-rebuild` with the discount periods — env, schedule and behaviour are described there.
 *
 * Usage in customer project (netlify/functions/discount_rebuild.mts):
 *
 *   import type { Config } from '@netlify/functions'
 *   import { createDiscountRebuildHandler } from '@itsapps/itsshops-core-front/functions/discount-rebuild'
 *   export const config: Config = { schedule: '5 23 * * *' }
 *   export default createDiscountRebuildHandler()
 */
import { fetchDatedAutomaticDiscounts } from '../services/sanity'
import { createDatedRebuildHandler } from './dated-rebuild'

export { isBoundaryDay } from './dated-rebuild'

export function createDiscountRebuildHandler() {
  return createDatedRebuildHandler({ fetchPeriods: fetchDatedAutomaticDiscounts, title: 'Discount period' })
}
