// @vitest-environment jsdom
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest'
import type { CartItem } from '../cart-store.js'
import type { CartPrices } from '../../types/data.js'
import { fillCartItem } from '../cart-item-render.js'

const CART_KEY = `itsshops_cart_${location.host}`
const item = (id: string, over: Partial<CartItem> = {}): CartItem => ({
  id, title: `Title ${id}`, price: 1000, quantity: 1, imageUrl: '', url: '#', ...over,
})
const setCart = (items: CartItem[]) => {
  localStorage.setItem(CART_KEY, JSON.stringify(items))
  document.dispatchEvent(new CustomEvent('cart:updated'))
}

const ROW = `<div class="cart-item" data-cart-item>
  <img data-slot="image"><a data-slot="title"></a><span data-slot="subtitle" hidden></span>
  <div class="cart-item__row">
    <div data-qty-control><button data-qty-decrease>−</button><output data-qty-value aria-live="polite">1</output><button data-qty-increase>+</button></div>
    <s data-cart-price-regular hidden><span class="sr-only">Statt: </span><span data-slot="regular-price"></span></s>
    <span class="sr-only" data-cart-price-now hidden>Jetzt: </span>
    <span data-slot="price"></span>
    <button data-cart-remove>x</button>
  </div>
</div>`

const fmt = (c: number) => `€${(c / 100).toFixed(2)}`

describe('fillCartItem price', () => {
  const el = () => {
    const t = document.createElement('template')
    t.innerHTML = ROW
    return t.content.firstElementChild as HTMLElement
  }
  const text = (e: HTMLElement, s: string) => e.querySelector(s)!.textContent

  it('discounted: struck regular line total + now prefix + current line total', () => {
    const e = el()
    fillCartItem(e, item('a', { quantity: 2 }), fmt, undefined, 800)
    expect(e.querySelector<HTMLElement>('[data-cart-price-regular]')!.hidden).toBe(false)
    expect(e.querySelector<HTMLElement>('[data-cart-price-now]')!.hidden).toBe(false)
    expect(text(e, '[data-slot="regular-price"]')).toBe('€20.00')
    expect(text(e, '[data-slot="price"]')).toBe('€16.00')
  })

  it('not discounted / no 5th argument → both hidden, regular line total (also on a reused row)', () => {
    const e = el()
    fillCartItem(e, item('a', { quantity: 2 }), fmt, undefined, 800)
    fillCartItem(e, item('a', { quantity: 2 }), fmt)
    expect(e.querySelector<HTMLElement>('[data-cart-price-regular]')!.hidden).toBe(true)
    expect(e.querySelector<HTMLElement>('[data-cart-price-now]')!.hidden).toBe(true)
    expect(text(e, '[data-slot="price"]')).toBe('€20.00')
    fillCartItem(e, item('a'), fmt, undefined, 1000)
    expect(e.querySelector<HTMLElement>('[data-cart-price-regular]')!.hidden).toBe(true)
  })
})

describe('cart drawer', () => {
  let resolveMap: (m: CartPrices | null) => void
  const rows = () => Array.from(document.querySelectorAll<HTMLElement>('[data-cart-items] [data-cart-item]'))
  const row = (id: string) => document.querySelector<HTMLElement>(`[data-cart-item-id="${id}"]`)!
  const btn = (id: string, sel: string) => row(id).querySelector<HTMLButtonElement>(sel)!

  beforeAll(async () => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn(() => new Promise(resolve => {
      resolveMap = m => resolve({ ok: true, json: async () => m })
    })))
    document.body.innerHTML = `
      <div id="cart-sidebar" tabindex="-1" aria-hidden="true" inert data-cart-prices-url="/cart-prices.json">
        <div data-cart-items><p data-cart-empty>Leer</p></div>
        <span data-cart-total></span>
      </div>
      <template id="cart-item-template">${ROW}</template>`
    const { initCart } = await import('../cart-ui.js')
    initCart()
    // Let the inert drawer take focus in jsdom.
    document.getElementById('cart-sidebar')!.removeAttribute('inert')
  })

  beforeEach(() => setCart([item('a'), item('b'), item('c')]))

  it('starts the price fetch on the first non-empty cart (not at an empty init)', () => {
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('after "+" the same button keeps the focus; "+" twice → 3', () => {
    const plus = btn('a', '[data-qty-increase]')
    plus.focus()
    plus.click()
    expect(document.activeElement).toBe(btn('a', '[data-qty-increase]'))
    expect(btn('a', '[data-qty-increase]')).toBe(plus)
    expect(row('a').querySelector('[data-qty-value]')!.textContent).toBe('2')
    plus.click()
    expect(row('a').querySelector('[data-qty-value]')!.textContent).toBe('3')
  })

  it('remove: middle → next line, last → previous, only line → drawer', () => {
    btn('b', '[data-cart-remove]').focus()
    btn('b', '[data-cart-remove]').click()
    expect(document.activeElement).toBe(btn('c', '[data-cart-remove]'))

    btn('c', '[data-cart-remove]').click()
    expect(document.activeElement).toBe(btn('a', '[data-cart-remove]'))

    btn('a', '[data-cart-remove]').click()
    expect(rows()).toHaveLength(0)
    expect(document.activeElement).toBe(document.getElementById('cart-sidebar'))
    expect(document.querySelector<HTMLElement>('[data-cart-empty]')!.hidden).toBe(false)
  })

  it('"−" at quantity 1 removes the line and moves focus on', () => {
    const minus = btn('a', '[data-qty-decrease]')
    minus.focus()
    minus.click()
    expect(rows().map(r => r.dataset.cartItemId)).toEqual(['b', 'c'])
    expect(document.activeElement).toBe(btn('b', '[data-cart-remove]'))
  })

  it('the map arriving keeps the focus, shows current prices + total and current links', async () => {
    document.documentElement.lang = 'en'
    const plus = btn('b', '[data-qty-increase]')
    plus.focus()
    resolveMap({
      timeZone: 'Europe/Vienna',
      variants: { b: { price: 1000, current: 800, validTo: null } },
      urls: { b: { de: '/de/produkte/b-neu/', en: '/en/products/b-new/' } },
    })
    await new Promise(r => setTimeout(r, 0))
    document.documentElement.lang = ''
    expect(document.activeElement).toBe(plus)
    // a stale line link is replaced by the page locale's URL; a line without an entry keeps its own
    expect(row('b').querySelector('[data-slot="title"]')!.getAttribute('href')).toBe('/en/products/b-new/')
    expect(row('a').querySelector('[data-slot="title"]')!.getAttribute('href')).toBe('#')
    expect(row('b').querySelector('[data-slot="price"]')!.textContent).toContain('8')
    expect(row('b').querySelector<HTMLElement>('[data-cart-price-regular]')!.hidden).toBe(false)
    expect(row('a').querySelector<HTMLElement>('[data-cart-price-regular]')!.hidden).toBe(true)
    const total = document.querySelector('[data-cart-total]')!.textContent!
    expect(total.replace(/\D/g, '')).toBe('2800')
  })
})
