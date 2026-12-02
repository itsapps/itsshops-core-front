// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { CheckoutSummary } from '../checkout-summary.js'
import type { CartItem } from '../cart-store.js'
import type { ValidatedCartItemResponse } from '../../shared/checkout-api.js'

const ROW = `<div class="cart-item" data-cart-item>
  <img data-slot="image"><a data-slot="title"></a><span data-slot="subtitle" hidden></span>
  <div><button data-qty-decrease>−</button><output data-qty-value>1</output><button data-qty-increase>+</button>
  <span data-slot="price"></span><button data-cart-remove>x</button></div>
  <span data-slot="stock-note" hidden></span>
</div>`

const cartItem = (id: string, over: Partial<CartItem> = {}): CartItem => ({
  id, title: id, price: 1000, quantity: 1, imageUrl: '', url: '#', ...over,
})
const line = (variantId: string, over: Partial<ValidatedCartItemResponse> = {}) => ({
  variantId, title: variantId, price: 1000, quantity: 1, requestedQuantity: 1, ...over,
}) as ValidatedCartItemResponse

describe('CheckoutSummary keeps its rows', () => {
  let summary: CheckoutSummary
  let items: HTMLElement
  const onQuantityChange = vi.fn()
  const onRemove = vi.fn()
  const row = (id: string) => items.querySelector<HTMLElement>(`[data-cart-item-id="${id}"]`)!
  const btn = (id: string, sel: string) => row(id).querySelector<HTMLButtonElement>(sel)!
  const local = (cart: CartItem[]) => new Map(cart.map(i => [i.id, i]))

  beforeEach(() => {
    document.body.innerHTML = `<div data-checkout-items></div><dl data-totals></dl>
      <template id="checkout-item-template">${ROW}</template>
      <template id="checkout-totals-row-template"><div><dt><span data-slot="label"></span><code data-slot="code" hidden></code></dt><dd data-slot="value"></dd></div></template>`
    items = document.querySelector('[data-checkout-items]')!
    summary = new CheckoutSummary(items, document.querySelector('[data-totals]')!, 'de', 'EUR')
    summary.setEvents({ onQuantityChange, onRemove })
    onQuantityChange.mockClear()
    onRemove.mockClear()
  })

  it('pre-render rows are reused by the server answer; focused "+" keeps the focus', () => {
    const cart = [cartItem('a'), cartItem('b')]
    summary.renderCartItems(cart)
    const plus = btn('a', '[data-qty-increase]')
    plus.focus()
    summary.renderItems([line('a'), line('b')], local(cart))
    expect(btn('a', '[data-qty-increase]')).toBe(plus)
    expect(document.activeElement).toBe(plus)
  })

  it('one click → one onQuantityChange after several renders', () => {
    const cart = [cartItem('a')]
    summary.renderCartItems(cart)
    summary.renderItems([line('a')], local(cart))
    summary.renderItems([line('a')], local(cart))
    btn('a', '[data-qty-increase]').click()
    expect(onQuantityChange).toHaveBeenCalledTimes(1)
    expect(onQuantityChange).toHaveBeenCalledWith('a', 2)
  })

  it('server caps 5 → 3, then "+" → 4 (row state, not the old closure)', () => {
    const cart = [cartItem('a', { quantity: 5 })]
    summary.renderCartItems(cart)
    summary.renderItems([line('a', { quantity: 3, requestedQuantity: 5 })], local(cart))
    btn('a', '[data-qty-increase]').click()
    expect(onQuantityChange).toHaveBeenLastCalledWith('a', 4)
  })

  it('price change → "+" shows the new unit price × qty', () => {
    const cart = [cartItem('a')]
    summary.renderCartItems(cart)
    summary.renderItems([line('a', { price: 1500 })], local(cart))
    btn('a', '[data-qty-increase]').click()
    expect(row('a').querySelector('[data-slot="price"]')!.textContent!.replace(/\D/g, '')).toBe('3000')
  })

  it('"−" at 1 does nothing (checkout never removes via "−")', () => {
    summary.renderCartItems([cartItem('a')])
    btn('a', '[data-qty-decrease]').click()
    expect(onQuantityChange).not.toHaveBeenCalled()
  })

  it('stock note shown, then hidden again on the reused row', () => {
    const cart = [cartItem('a', { quantity: 5 })]
    summary.renderItems([line('a', { quantity: 3, requestedQuantity: 5 })], local(cart))
    const note = row('a').querySelector<HTMLElement>('[data-slot="stock-note"]')!
    expect(note.hidden).toBe(false)
    summary.renderItems([line('a', { quantity: 3, requestedQuantity: 3 })], local(cart))
    expect(note.hidden).toBe(true)
    expect(note.textContent).toBe('')
  })

  it('remove → focus to the next line\'s remove; onRemove called', () => {
    summary.renderCartItems([cartItem('a'), cartItem('b')])
    const remove = btn('a', '[data-cart-remove]')
    remove.focus()
    remove.click()
    expect(onRemove).toHaveBeenCalledWith('a')
    expect(row('a')).toBeNull()
    expect(document.activeElement).toBe(btn('b', '[data-cart-remove]'))
  })

  it('a line the server drops disappears', () => {
    const cart = [cartItem('a'), cartItem('b')]
    summary.renderCartItems(cart)
    summary.renderItems([line('b')], local(cart))
    expect(Array.from(items.children).map(e => (e as HTMLElement).dataset.cartItemId)).toEqual(['b'])
  })
})
