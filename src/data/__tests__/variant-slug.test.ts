import { describe, expect, it } from 'vitest'
import { resolveVariants } from '../resolve/variants'
import { makeCtx } from '../resolve/context'

const i18n = (de: string, en?: string) => [{ language: 'de', value: de }, ...(en ? [{ language: 'en', value: en }] : [])]

/** Resolves two same-named wines; the second product may carry a `slug` (URL-Name). */
const urls = (second: Record<string, unknown>, locale = 'de', variantTitle?: unknown) => {
  const products = [
    { _id: 'a', kind: 'wine', title: i18n('Reserve') },
    { _id: 'b', kind: 'wine', title: i18n('Reserve'), ...second },
  ]
  const variants = [
    { _id: 'va', productId: 'a', status: 'active', wine: { volume: 750, vintage: '2024' } },
    { _id: 'vb', productId: 'b', status: 'active', title: variantTitle, wine: { volume: 750, vintage: '2024' } },
  ]
  const ctx = makeCtx(locale as never, 'de' as never, (k: string) => k)
  return resolveVariants(variants, new Map(products.map((p) => [p._id, p])), ctx,
    { de: { product: 'produkte' }, en: { product: 'products' } } as never, new Map(),
    new Map([['a', [variants[0]]], ['b', [variants[1]]]]), new Map()).map((v) => v.url)
}

describe('product URL base', () => {
  it('same-named products without a slug: -2', () => {
    expect(urls({})).toEqual(['/de/produkte/reserve-750ml-2024/', '/de/produkte/reserve-750ml-2024-2/'])
  })

  it("the product's slug replaces the title; volume and vintage stay", () => {
    expect(urls({ slug: i18n('reserve-riesling') })[1]).toBe('/de/produkte/reserve-riesling-750ml-2024/')
  })

  it('falls back to the default locale like the title', () => {
    expect(urls({ slug: i18n('reserve-riesling') }, 'en')[1]).toBe('/en/products/reserve-riesling-750ml-2024/')
  })

  it("a variant's own title still wins", () => {
    expect(urls({ slug: i18n('reserve-riesling') }, 'de', i18n('Sonderedition'))[1])
      .toBe('/de/produkte/sonderedition-750ml-2024/')
  })
})
