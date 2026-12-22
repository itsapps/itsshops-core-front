// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { initCheckout } from '../checkout.js'

vi.mock('@stripe/stripe-js', () => ({ loadStripe: async () => ({}) }))

afterEach(() => localStorage.clear())

it('opened with an empty cart: shows the message and is no longer busy', async () => {
  document.body.innerHTML = `
    <div data-checkout data-checkout-state="loading" aria-busy="true" data-stripe-key="pk_test" data-t-cart-empty="Warenkorb leer">
      <form data-checkout-form>
        <div data-checkout-items></div>
        <dl data-checkout-totals></dl>
        <div data-checkout-shipping></div>
        <div data-checkout-payment></div>
        <button data-checkout-submit></button>
      </form>
    </div>`
  await initCheckout()

  const container = document.querySelector<HTMLElement>('[data-checkout]')!
  expect(container.querySelector('[data-checkout-empty]')!.textContent).toBe('Warenkorb leer')
  expect(container.getAttribute('aria-busy')).toBe('false')
  expect(container.dataset.checkoutState).toBe('ready')
})
