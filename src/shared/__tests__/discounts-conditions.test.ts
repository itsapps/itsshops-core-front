import { describe, it, expect } from 'vitest'
import { checkConditions, isHintDiscount, isPriceDiscount, isUnconditional } from '../discounts/conditions.js'
import type { DiscountInput, DiscountLine } from '../discounts/types.js'
import { discount, line } from './discounts-fixtures.js'

const now = new Date('2026-11-20T12:00:00Z')

function check(d: DiscountInput, lines: DiscountLine[] = [line(1000)], eligible = lines.map(() => true), emailRedemptions?: Record<string, number>) {
  return checkConditions({ discount: d, lines, eligible, now, emailRedemptions })
}

describe('discount conditions', () => {
  it('passes a plain enabled discount', () => {
    expect(check(discount())).toBeNull()
  })

  it('disabled', () => {
    expect(check(discount({ enabled: false }))).toBe('COUPON_DISABLED')
    expect(check(discount({ enabled: null }))).toBe('COUPON_DISABLED')
  })

  it('date range, with boundaries', () => {
    expect(check(discount({ validFrom: '2026-11-21T00:00:00Z' }))).toBe('COUPON_NOT_YET_VALID')
    expect(check(discount({ validFrom: now.toISOString() }))).toBeNull()
    expect(check(discount({ validTo: '2026-11-19T00:00:00Z' }))).toBe('COUPON_EXPIRED')
    expect(check(discount({ validTo: now.toISOString() }))).toBeNull()
  })

  it('date-only period: whole days in the shop zone, both ends inclusive', () => {
    const at = (iso: string, d: DiscountInput) =>
      checkConditions({ discount: d, lines: [line(1000)], eligible: [true], now: new Date(iso), timeZone: 'Europe/Vienna' })
    const period = discount({ validFrom: '2026-11-21', validTo: '2026-11-30' })
    // start day 00:00 Vienna = 2026-11-20T23:00Z
    expect(at('2026-11-20T22:59:00Z', period)).toBe('COUPON_NOT_YET_VALID')
    expect(at('2026-11-20T23:00:00Z', period)).toBeNull()
    // end day 23:59 Vienna = 2026-11-30T22:59Z
    expect(at('2026-11-30T22:59:00Z', period)).toBeNull()
    expect(at('2026-11-30T23:00:00Z', period)).toBe('COUPON_EXPIRED')
    // one-day period
    expect(at('2026-12-24T12:00:00Z', discount({ validFrom: '2026-12-24', validTo: '2026-12-24' }))).toBeNull()
  })

  it('date-only period across DST (2026-03-29 and 2026-10-25)', () => {
    const at = (iso: string, d: DiscountInput) =>
      checkConditions({ discount: d, lines: [line(1000)], eligible: [true], now: new Date(iso), timeZone: 'Europe/Vienna' })
    // CEST starts 2026-03-29: that day ends 21:59Z
    expect(at('2026-03-29T21:59:00Z', discount({ validTo: '2026-03-29' }))).toBeNull()
    expect(at('2026-03-29T22:00:00Z', discount({ validTo: '2026-03-29' }))).toBe('COUPON_EXPIRED')
    // CEST ends 2026-10-25: that day starts 2026-10-24T22:00Z and ends 2026-10-25T22:59Z
    expect(at('2026-10-24T21:59:00Z', discount({ validFrom: '2026-10-25' }))).toBe('COUPON_NOT_YET_VALID')
    expect(at('2026-10-24T22:00:00Z', discount({ validFrom: '2026-10-25' }))).toBeNull()
    expect(at('2026-10-25T22:59:00Z', discount({ validTo: '2026-10-25' }))).toBeNull()
    expect(at('2026-10-25T23:00:00Z', discount({ validTo: '2026-10-25' }))).toBe('COUPON_EXPIRED')
  })

  it('legacy datetime bounds count as their shop day', () => {
    const at = (iso: string, d: DiscountInput) =>
      checkConditions({ discount: d, lines: [line(1000)], eligible: [true], now: new Date(iso), timeZone: 'Europe/Vienna' })
    // 2026-11-30T22:59Z is 23:59 Vienna on the 30th → valid through that day
    expect(at('2026-11-30T22:59:30Z', discount({ validTo: '2026-11-30T22:59:00Z' }))).toBeNull()
    // 2026-10-21T22:00Z = 2026-10-22 00:00 Vienna
    expect(at('2026-10-21T22:30:00Z', discount({ validFrom: '2026-10-21T22:00:00Z' }))).toBeNull()
    expect(at('2026-10-21T21:59:00Z', discount({ validFrom: '2026-10-21T22:00:00Z' }))).toBe('COUPON_NOT_YET_VALID')
  })

  it('total limit', () => {
    expect(check(discount({ maxRedemptions: 5, redemptionCount: 5 }))).toBe('COUPON_EXHAUSTED')
    expect(check(discount({ maxRedemptions: 5, redemptionCount: 4 }))).toBeNull()
    expect(check(discount({ maxRedemptions: 1, redemptionCount: null }))).toBeNull()
  })

  it('limit per email: only with counts, only for codes', () => {
    const d = discount({ _id: 'x', maxPerEmail: 1 })
    expect(check(d)).toBeNull() // no email known (calculate)
    expect(check(d, undefined, undefined, { x: 0 })).toBeNull()
    expect(check(d, undefined, undefined, { x: 1 })).toBe('COUPON_LIMIT_PER_EMAIL')
    expect(check(discount({ _id: 'x', trigger: 'automatic', maxPerEmail: 1 }), undefined, undefined, { x: 3 })).toBeNull()
  })

  it('no eligible line → not applicable', () => {
    expect(check(discount(), [line(1000)], [false])).toBe('COUPON_NOT_APPLICABLE')
  })

  it('min subtotal on the whole cart (default), boundary inclusive', () => {
    const lines = [line(3000), line(2000)]
    expect(check(discount({ minSubtotal: 5000 }), lines, [true, false])).toBeNull()
    expect(check(discount({ minSubtotal: 5001 }), lines, [true, false])).toBe('COUPON_BELOW_MINIMUM')
  })

  it('min subtotal on matching items', () => {
    const lines = [line(3000), line(2000)]
    expect(check(discount({ minSubtotal: 3000, minSubtotalBasis: 'matching' }), lines, [true, false])).toBeNull()
    expect(check(discount({ minSubtotal: 3001, minSubtotalBasis: 'matching' }), lines, [true, false])).toBe('COUPON_BELOW_MINIMUM')
  })

  it('min quantity counts units of matching lines; a bundle counts 1 per quantity', () => {
    const lines = [line(1000, 2), line(4990, 1, { kind: 'bundle' }, [3000, 1990]), line(500, 5)]
    expect(check(discount({ minQuantity: 3 }), lines, [true, true, false])).toBeNull()
    expect(check(discount({ minQuantity: 4 }), lines, [true, true, false])).toBe('COUPON_BELOW_MIN_QUANTITY')
  })

  it('reports the first failing condition', () => {
    expect(check(discount({ enabled: false, validTo: '2020-01-01' }))).toBe('COUPON_DISABLED')
    expect(check(discount({ minSubtotal: 99999 }), [line(1)], [false])).toBe('COUPON_NOT_APPLICABLE')
  })
})

describe('isUnconditional', () => {
  it('true with only appliesTo', () => {
    expect(isUnconditional(discount({ appliesTo: { include: { kinds: ['bundle'] } } }))).toBe(true)
    expect(isUnconditional(discount({ minSubtotal: 0, minQuantity: null }))).toBe(true)
  })

  it('false with any other condition', () => {
    expect(isUnconditional(discount({ minSubtotal: 100 }))).toBe(false)
    expect(isUnconditional(discount({ minQuantity: 2 }))).toBe(false)
    expect(isUnconditional(discount({ validFrom: '2026-01-01' }))).toBe(false)
    expect(isUnconditional(discount({ validTo: '2027-01-01' }))).toBe(false)
    expect(isUnconditional(discount({ maxRedemptions: 10 }))).toBe(false)
    expect(isUnconditional(discount({ maxPerEmail: 1 }))).toBe(false)
  })
})

describe('isPriceDiscount / isHintDiscount', () => {
  const auto = (over: Partial<DiscountInput> = {}) => discount({ trigger: 'automatic', code: null, target: 'items', ...over })

  it('price: items or order percent without threshold or limit; a period is fine', () => {
    expect(isPriceDiscount(auto())).toBe(true)
    expect(isPriceDiscount(auto({ valueType: 'fixed', value: 200 }))).toBe(true)
    expect(isPriceDiscount(auto({ target: 'order' }))).toBe(true)
    expect(isPriceDiscount(auto({ validFrom: '2026-12-01', validTo: '2026-12-24' }))).toBe(true)
    expect(isPriceDiscount(auto({ target: 'order', valueType: 'fixed', value: 500 }))).toBe(false)
    expect(isPriceDiscount(auto({ target: 'shipping', valueType: 'free' }))).toBe(false)
    expect(isPriceDiscount(auto({ minQuantity: 6 }))).toBe(false)
    expect(isPriceDiscount(auto({ minSubtotal: 10000 }))).toBe(false)
    expect(isPriceDiscount(auto({ maxRedemptions: 10 }))).toBe(false)
    expect(isPriceDiscount(auto({ maxPerEmail: 1 }))).toBe(false)
  })

  it('hint: same targets, a minimum quantity or subtotal, no limit', () => {
    expect(isHintDiscount(auto({ minQuantity: 6 }))).toBe(true)
    expect(isHintDiscount(auto({ minSubtotal: 10000, target: 'order' }))).toBe(true)
    expect(isHintDiscount(auto({ minQuantity: 6, validTo: '2026-12-24' }))).toBe(true)
    expect(isHintDiscount(auto())).toBe(false)
    expect(isHintDiscount(auto({ minQuantity: 6, maxRedemptions: 10 }))).toBe(false)
    expect(isHintDiscount(auto({ minSubtotal: 10000, target: 'order', valueType: 'fixed', value: 500 }))).toBe(false)
  })
})
