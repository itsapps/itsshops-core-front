// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import nunjucks from 'nunjucks'
import path from 'node:path'
import de from '../../i18n/translations/de_11ty'
import { noPricing } from '../../data/resolve/variants'

const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.resolve(__dirname, '..')), { autoescape: true })
env.addFilter('trans', (key: string, params: Record<string, unknown> = {}) => {
  const value = key.split('.').reduce<any>((o, k) => o?.[k], de)
  return typeof value === 'string'
    ? value.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (k in params ? String(params[k]) : ''))
    : key
})
// Stub of the `image` shortcode (cards here have no image).
env.addExtension('image', {
  tags: ['image'],
  parse(parser: any, nodes: any) {
    const tok = parser.nextToken()
    const args = parser.parseSignature(null, true)
    parser.advanceAfterBlockEnd(tok.value)
    return new nodes.CallExtension(this, 'run', args)
  },
  run: () => '<img alt="">',
} as any)
for (const name of ['formatVolume', 'json', 'imageUrl', 'cartImage']) env.addFilter(name, (v: unknown) => String(v ?? ''))
env.addFilter('formatPrice', (cents: number) => `€${(cents / 100).toFixed(2).replace('.', ',')}`)

const macros = (call: string, product: object) =>
  env.renderString(`{% from "macros/product.njk" import productPricing, productPrice, productBadges, productDiscountHints %}${call}`, { product })

const doc = (html: string) => {
  const el = document.createElement('div')
  el.innerHTML = html
  return el
}
const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim()

const wine = (over: Record<string, unknown> = {}) => ({
  _id: 'v1', locale: 'de', kind: 'wine', status: 'active', title: 'Zweigelt', label: '0,75 l · 2022',
  url: '/de/zweigelt', price: 4800, wine: { volume: 750 }, bundleItemsTotal: null, pricing: noPricing(4800), ...over,
})
const discounted = (over: Record<string, unknown> = {}) => wine({
  pricing: {
    current: 4320, saving: 480, percent: 10, validTo: null, hints: [],
    discounts: [{ title: 'Adventaktion', amount: 480, percent: 10, validTo: null }],
  },
  ...over,
})

describe('productPrice', () => {
  it('without a discount: amount + per-litre only, as before', () => {
    const el = doc(macros('{{ productPrice(product, perLiter=true) }}', wine()))
    const price = el.querySelector('.product__price')!
    expect(Array.from(price.children).map(c => c.className)).toEqual(['product__price-amount', 'product__price-per-liter'])
    expect(text(price.querySelector('.product__price-amount'))).toBe('€48,00')
    expect(el.querySelector('s')).toBeNull()
  })

  it('with a discount: regular (struck), amount, per-litre from the current price, discount — in this order', () => {
    const el = doc(macros('{{ productPrice(product, perLiter=true) }}', discounted()))
    const price = el.querySelector('.product__price')!
    expect(Array.from(price.children).map(c => c.className)).toEqual([
      'product__price-regular', 'product__price-amount', 'product__price-per-liter', 'product__price-discount',
    ])
    expect(text(price.querySelector('s'))).toBe('Statt: €48,00')
    expect(text(price.querySelector('.product__price-amount'))).toBe('Jetzt: €43,20')
    expect(text(price.querySelector('.product__price-per-liter'))).toBe('(€57,60/l)')
    expect(text(price.querySelector('.product__price-discount'))).toBe('Adventaktion −10 %')
    expect(el.querySelectorAll('s')).toHaveLength(1)
  })

  it('a stack / fixed discount shows the amount', () => {
    const el = doc(macros('{{ productPrice(product) }}', discounted({
      pricing: {
        current: 4120, saving: 680, percent: null, validTo: null, hints: [],
        discounts: [{ title: 'A', amount: 480, percent: 10, validTo: null }, { title: 'B', amount: 200, percent: null, validTo: null }],
      },
    })))
    expect(text(el.querySelector('.product__price-discount'))).toBe('A, B −€6,80')
  })

  it('no price → nothing', () => {
    expect(macros('{{ productPrice(product) }}', wine({ price: 0, pricing: noPricing(0) })).trim()).toBe('')
  })
})

describe('productPricing', () => {
  it('bundle: struck price + bundle line with the saving against the current price', () => {
    const el = doc(macros('{{ productPricing(product, class="product-card__price", hints=false) }}', discounted({
      kind: 'bundle', wine: null, bundleItemsTotal: 5400,
    })))
    expect(el.querySelector('.product-card__price-regular')).not.toBeNull()
    expect(text(el.querySelector('.product-card__bundle-total'))).toBe('Statt €54,00 bei Einzelkauf – Sie sparen €10,80')
  })

  it('hints on, off', () => {
    const product = wine({
      pricing: { ...noPricing(4800), hints: [
        { title: 'Kistenrabatt', minQuantity: 6, minSubtotal: null, percent: 10, amount: null },
        { title: 'Ab 100', minQuantity: null, minSubtotal: 10000, percent: null, amount: 500 },
      ] },
    })
    const el = doc(macros('{{ productPricing(product) }}', product))
    expect(Array.from(el.querySelectorAll('.product__discount-hints li')).map(text)).toEqual([
      'Ab 6 Flaschen: Kistenrabatt −10 %',
      'Ab €100,00 Bestellwert: Ab 100 −€5,00',
    ])
    expect(doc(macros('{{ productPricing(product, hints=false) }}', product)).querySelector('ul')).toBeNull()
  })
})

describe('productBadges', () => {
  it('discount + status in statuses; nothing → no list', () => {
    const el = doc(macros('{{ productBadges(product) }}', discounted({ status: 'comingSoon' })))
    expect(Array.from(el.querySelectorAll('li')).map(text)).toEqual(['Aktion', 'Demnächst'])
    expect(macros('{{ productBadges(product) }}', wine()).trim()).toBe('')
    expect(macros('{{ productBadges(product, statuses=[]) }}', wine({ status: 'soldOut' })).trim()).toBe('')
  })
})

describe('core card', () => {
  const card = (product: object, checkout = true) => doc(env.render('core/components/product/card.njk', {
    product, coreConfig: { features: { shop: { checkout } } }, imageSizes: {},
  }))

  it('one tab stop: the title link names the variant; image link hidden from AT and tab order', () => {
    const el = card({ ...discounted(), image: null })
    const links = Array.from(el.querySelectorAll('a'))
    expect(links).toHaveLength(2)
    const [image, title] = links
    expect(image.getAttribute('aria-hidden')).toBe('true')
    expect(image.getAttribute('tabindex')).toBe('-1')
    expect(text(title)).toBe('Zweigelt – 0,75 l · 2022')
    expect(title.closest('h2')).not.toBeNull()
  })

  it('every variant part sits in __variant-info; no hints on the card', () => {
    const el = card({
      ...discounted({ pricing: { ...discounted().pricing, hints: [{ title: 'K', minQuantity: 6, minSubtotal: null, percent: 10, amount: null }] } }),
      image: null, grantsFreeShipping: true,
    })
    const info = el.querySelector('.product-card__variant-info')!
    for (const sel of ['.product-card__label', '.product-card__badges', '.product-card__price', '.product-card__free-shipping']) {
      expect(info.querySelector(sel), sel).not.toBeNull()
    }
    expect(el.querySelector('.product-card__discount-hints')).toBeNull()
  })

  it('with checkout no status badge (the actions show it); without checkout the badge', () => {
    expect(card({ ...wine({ status: 'soldOut' }), image: null }).querySelector('.product-card__badges')).toBeNull()
    expect(text(card({ ...wine({ status: 'soldOut' }), image: null }, false).querySelector('.product-card__badges'))).toBe('Ausverkauft')
  })
})
