import type { SanityClient } from '@sanity/client'
import { buildAutomaticDiscountsQuery } from './queries'
import {
  isHintDiscount, isPriceDiscount, isUnconditional, toDiscountInput,
  type DiscountInput, type ProductSelector, type RawDiscount,
} from '../shared/discounts'

export interface BuildDiscounts {
  /**
   * Automatic shipping discounts the build may state as a static claim (card note, tax line,
   * "Versand & Zahlung", schema.org shipping rate 0): only rules without dates / limits /
   * thresholds (`isUnconditional`). Titles are `''` (never shown).
   */
  shipping: DiscountInput[]
  /**
   * Automatic items/order discounts a product may show (`isPriceDiscount` / `isHintDiscount`),
   * raw — the caller resolves the title per locale (`toDiscountInput`).
   */
  product: RawDiscount[]
  /** `shopSettings.discountExclusions` (raw, like checkout's). */
  exclusions: ProductSelector | null
}

const EMPTY: BuildDiscounts = { shipping: [], product: [], exclusions: null }

/**
 * The automatic discounts the build shows on products (only with checkout) — checkout still
 * evaluates every rule live; the build output is display only.
 *
 * Plain `client.fetch`, never the resolver's `fetchQuery`: in preview builds that enables stega,
 * which encodes strings such as `appliesTo.kinds` ("bundle" + invisible chars), so the selector
 * would never match. The exclusions come from this query for the same reason
 * (`buildShopSettingsQuery()` runs through `fetchQuery`).
 */
export async function fetchBuildDiscounts(
  client: Pick<SanityClient, 'fetch'>,
  features: { shop: { enabled: boolean; checkout: boolean } },
): Promise<BuildDiscounts> {
  if (!features.shop.enabled || !features.shop.checkout) return EMPTY
  const raw = await client.fetch<{ discounts?: RawDiscount[] | null; exclusions?: ProductSelector | null } | null>(
    buildAutomaticDiscountsQuery(),
  )
  const discounts = raw?.discounts ?? []
  return {
    shipping: discounts
      .filter(d => d.target === 'shipping')
      .map(d => toDiscountInput(d, () => ''))
      .filter(isUnconditional),
    product: discounts.filter(d => {
      if (d.target === 'shipping') return false
      const input = toDiscountInput(d, () => '')
      return isPriceDiscount(input) || isHintDiscount(input)
    }),
    exclusions: raw?.exclusions ?? null,
  }
}
