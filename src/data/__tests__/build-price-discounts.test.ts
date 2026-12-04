import { describe, expect, it } from 'vitest'
import { applyBuildPriceDiscounts, buildCartPrices, noPricing } from '../resolve/variants'
import type { DiscountInput } from '../../shared/discounts'
import type { ResolvedVariant } from '../../types/data'

const TZ = 'Europe/Vienna'
const NOW = new Date('2026-12-10T12:00:00Z')
const parents = new Map<string, string | null>([['red', 'wine'], ['wine', null]])

const variant = (over: Partial<ResolvedVariant> = {}): ResolvedVariant => {
  const price = over.price ?? 4800
  return {
    _id: 'v1', product: { _id: 'p1', title: 'P', description: null }, kind: 'wine', status: 'active',
    categories: [{ _id: 'red' }], manufacturers: [], price, pricing: noPricing(price), ...over,
  } as unknown as ResolvedVariant
}

const auto = (over: Partial<DiscountInput> = {}): DiscountInput => ({
  _id: 'd1', title: 'Adventaktion', trigger: 'automatic', enabled: true, target: 'items',
  valueType: 'percent', value: 10, appliesTo: null, combinesWith: {}, ...over,
})

function run(v: ResolvedVariant, discounts: DiscountInput[], exclusions: any = null, now = NOW) {
  applyBuildPriceDiscounts([v], discounts, exclusions, parents, now, TZ)
  return v.pricing
}

describe('applyBuildPriceDiscounts', () => {
  it('a percent discount: current, saving, percent; price unchanged', () => {
    const v = variant()
    const p = run(v, [auto()])
    expect(p).toMatchObject({ current: 4320, saving: 480, percent: 10, validTo: null, hints: [] })
    expect(p.discounts).toEqual([{ title: 'Adventaktion', amount: 480, percent: 10, validTo: null }])
    expect(v.price).toBe(4800)
  })

  it('rounds the percent per unit down (floor)', () => {
    expect(run(variant({ price: 999 }), [auto()]).current).toBe(900) // 999 − floor(99.9)
  })

  it('selector by category (with ancestors); non-matching variant untouched', () => {
    const d = auto({ appliesTo: { include: { categoryIds: ['wine'] } } })
    expect(run(variant(), [d]).saving).toBe(480)
    expect(run(variant({ categories: [] as never }), [d])).toEqual(noPricing(4800))
  })

  it('shop exclusions apply unless the discount ignores them', () => {
    const exclusions = { include: { kinds: ['wine'] } }
    expect(run(variant(), [auto()], exclusions).saving).toBe(0)
    expect(run(variant(), [auto({ ignoreShopExclusions: true })], exclusions).saving).toBe(480)
  })

  it('combinesWith: non-combinable → the larger one; combinable → stacked, no single percent', () => {
    const a = auto({ _id: 'a', title: 'A', value: 10 })
    const b = auto({ _id: 'b', title: 'B', valueType: 'fixed', value: 1000 })
    expect(run(variant(), [a, b]).discounts.map(d => d.title)).toEqual(['B'])
    const stacked = run(variant(), [
      { ...a, combinesWith: { items: true } }, { ...b, combinesWith: { items: true } },
    ])
    expect(stacked.discounts).toHaveLength(2)
    expect(stacked.percent).toBeNull()
    expect(stacked.saving).toBe(stacked.discounts.reduce((s, d) => s + d.amount, 0))
  })

  it('order percent counts per unit; order fixed is ignored', () => {
    expect(run(variant(), [auto({ target: 'order' })]).saving).toBe(480)
    expect(run(variant(), [auto({ target: 'order', valueType: 'fixed', value: 500 })]).saving).toBe(0)
  })

  it('period: running today (incl. end day), not before or after', () => {
    expect(run(variant(), [auto({ validFrom: '2026-12-10', validTo: '2026-12-24' })]))
      .toMatchObject({ saving: 480, validTo: '2026-12-24' })
    expect(run(variant(), [auto({ validFrom: '2026-12-11' })]).saving).toBe(0)
    expect(run(variant(), [auto({ validTo: '2026-12-09' })]).saving).toBe(0)
    expect(run(variant(), [auto({ validTo: '2026-12-10' })]).saving).toBe(480)
  })

  it('validTo: the earliest of the applied ones; legacy datetime → shop day', () => {
    const p = run(variant(), [
      auto({ _id: 'a', validTo: '2026-12-24', combinesWith: { items: true } }),
      auto({ _id: 'b', valueType: 'fixed', value: 100, validTo: '2026-12-20T22:59:00Z', combinesWith: { items: true } }),
    ])
    expect(p.validTo).toBe('2026-12-20')
  })

  it('bundle: discounted like any line', () => {
    expect(run(variant({ kind: 'bundle' }), [auto()]).current).toBe(4320)
  })

  it('skips unpriced and not-sellable variants', () => {
    expect(run(variant({ price: 0 }), [auto()]).saving).toBe(0)
    expect(run(variant({ status: 'soldOut' }), [auto()]).saving).toBe(0)
    expect(run(variant({ status: 'comingSoon' }), [auto()]).saving).toBe(480)
  })

  it('hints: minimum quantity / subtotal', () => {
    const qty = auto({ _id: 'q', title: 'Kistenrabatt', minQuantity: 6 })
    const sub = auto({ _id: 's', title: 'Ab 100', target: 'order', minSubtotal: 10000, valueType: 'percent', value: 5 })
    const p = run(variant(), [qty, sub])
    expect(p.saving).toBe(0)
    expect(p.hints).toEqual([
      { title: 'Kistenrabatt', minQuantity: 6, minSubtotal: null, percent: 10, amount: null },
      { title: 'Ab 100', minQuantity: null, minSubtotal: 10000, percent: 5, amount: null },
    ])
  })

  it('hint for a fixed per-unit discount carries the amount', () => {
    const p = run(variant(), [auto({ minQuantity: 6, valueType: 'fixed', value: 200 })])
    expect(p.hints[0]).toMatchObject({ percent: null, amount: 200 })
  })

  it('a larger non-combinable price discount wins at the hint quantity → no hint', () => {
    const price = auto({ _id: 'price', value: 20 })
    const hint = auto({ _id: 'hint', minQuantity: 6, value: 10 })
    const p = run(variant(), [price, hint])
    expect(p.percent).toBe(20)
    expect(p.hints).toEqual([])
  })

  it('a combinable hint shows next to the price discount', () => {
    const price = auto({ _id: 'price', value: 20, combinesWith: { items: true } })
    const hint = auto({ _id: 'hint', minQuantity: 6, value: 10, combinesWith: { items: true } })
    expect(run(variant(), [price, hint]).hints).toHaveLength(1)
  })

  it('hint not shown for a variant it does not apply to, or outside its period', () => {
    expect(run(variant(), [auto({ minQuantity: 6, appliesTo: { include: { kinds: ['physical'] } } })]).hints).toEqual([])
    expect(run(variant(), [auto({ minQuantity: 6, validTo: '2026-12-01' })]).hints).toEqual([])
  })
})

describe('buildCartPrices', () => {
  it('only discounted variants, with regular price, current and validTo', () => {
    const on = variant({ _id: 'on' })
    const off = variant({ _id: 'off', categories: [] as never })
    applyBuildPriceDiscounts([on, off], [auto({ appliesTo: { include: { categoryIds: ['wine'] } }, validTo: '2026-12-24' })], null, parents, NOW, TZ)
    expect(buildCartPrices([on, off], TZ)).toEqual({
      timeZone: TZ,
      variants: { on: { price: 4800, current: 4320, validTo: '2026-12-24' } },
      urls: {},
    })
  })

  it('urls: every variant, per locale', () => {
    const de = { ...variant({ _id: 'v' }), locale: 'de', url: '/de/produkte/a/' }
    const en = { ...variant({ _id: 'v' }), locale: 'en', url: '/en/products/a/' }
    expect(buildCartPrices([de], TZ, [de, en]).urls).toEqual({ v: { de: '/de/produkte/a/', en: '/en/products/a/' } })
  })

  it('empty for no products', () => {
    expect(buildCartPrices([], TZ)).toEqual({ timeZone: TZ, variants: {}, urls: {} })
  })
})
