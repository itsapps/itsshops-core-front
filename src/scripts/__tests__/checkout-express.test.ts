import { describe, it, expect, vi, beforeEach } from 'vitest'

import { CheckoutExpress, walletAddress, type ExpressCheckoutConfig } from '../checkout-express.js'
import type { CheckoutStripe } from '../checkout-stripe.js'

type Handler = (event: unknown) => unknown

function setup() {
  const handlers: Record<string, Handler> = {}
  const element = {
    mount: vi.fn(),
    unmount: vi.fn(),
    destroy: vi.fn(),
    on: vi.fn((name: string, fn: Handler) => { handlers[name] = fn }),
  }
  const stripe = {
    createExpressCheckoutElement: vi.fn(() => element),
    confirmPaymentWithDetails: vi.fn(async () => ({})),
    updateAmount: vi.fn(),
  }
  const onCreatePayment = vi.fn<ExpressCheckoutConfig['onCreatePayment']>(async () => ({ clientSecret: 'pi_1_secret_x' }))
  const express = new CheckoutExpress({
    stripe: stripe as unknown as CheckoutStripe,
    container: {} as HTMLElement,
    returnUrl: 'https://shop.example/thanks',
    allowedCountries: ['AT', 'DE'],
    labels: { shipping: 'Versand', pickup: 'Abholung' },
    getLatest: () => null,
    onAddressChange: async () => null,
    onRateChange: async () => null,
    onCreatePayment,
  })
  express.mount()
  return { express, stripe, handlers, onCreatePayment }
}

const wallet = (over: Record<string, unknown> = {}) => ({
  city: 'München', state: '', postal_code: '80331', country: 'DE', line1: 'Hauptstr. 1', line2: null, ...over,
})

const shippingAddress = { name: 'Erika Beschenkt', address: wallet() }
const billingDetails = {
  name: 'Max Muster', email: 'm@x.de', phone: '+43 660 1',
  address: wallet({ city: 'New York', postal_code: '10001', country: 'US', state: 'NY', line1: '1 Main St', line2: 'Apt 2' }),
}

function confirmEvent(over: Record<string, unknown> = {}) {
  return { billingDetails, shippingAddress, shippingRate: { id: 'dpd-de' }, paymentFailed: vi.fn(), ...over }
}

describe('walletAddress', () => {
  it('maps a wallet address; optional parts only when set', () => {
    expect(walletAddress(shippingAddress)).toEqual({
      name: 'Erika Beschenkt', line1: 'Hauptstr. 1', city: 'München', country: 'DE', zip: '80331',
    })
    expect(walletAddress(billingDetails, billingDetails.phone)).toEqual({
      name: 'Max Muster', line1: '1 Main St', line2: 'Apt 2', city: 'New York', country: 'US', zip: '10001',
      state: 'NY', phone: '+43 660 1',
    })
  })

  it('city/zip default to empty', () => {
    expect(walletAddress({ name: 'A', address: { line1: 'X', country: 'AT' } })).toMatchObject({ city: '', zip: '' })
  })

  it('null without a name, street or country', () => {
    expect(walletAddress(undefined)).toBeNull()
    expect(walletAddress({ name: '', address: wallet() })).toBeNull()
    expect(walletAddress({ name: 'A', address: wallet({ line1: '' }) })).toBeNull()
    expect(walletAddress({ name: 'A', address: wallet({ country: '' }) })).toBeNull()
    expect(walletAddress({ name: 'A' })).toBeNull()
  })
})

describe('CheckoutExpress', () => {
  let ctx: ReturnType<typeof setup>
  beforeEach(() => { ctx = setup() })

  it('asks the sheet for the billing address in both modes', () => {
    expect(ctx.stripe.createExpressCheckoutElement).toHaveBeenLastCalledWith(expect.objectContaining({
      shippingAddressRequired: true, billingAddressRequired: true, allowedShippingCountries: ['AT', 'DE'],
    }))
    ctx.express.setPickup('pu1')
    expect(ctx.stripe.createExpressCheckoutElement).toHaveBeenLastCalledWith(expect.objectContaining({
      shippingAddressRequired: false, billingAddressRequired: true,
    }))
  })

  it('delivery: a differing billing address goes to the order and to Stripe as billing details', async () => {
    await ctx.handlers.confirm(confirmEvent())
    expect(ctx.onCreatePayment).toHaveBeenCalledWith(expect.objectContaining({
      shipping: expect.objectContaining({ name: 'Erika Beschenkt', country: 'DE' }),
      billing: expect.objectContaining({ name: 'Max Muster', country: 'US', phone: '+43 660 1' }),
      email: 'm@x.de',
      shippingMethodId: 'dpd-de',
    }))
    expect(ctx.onCreatePayment.mock.calls[0][0].shipping).not.toHaveProperty('phone')
    const [, , details] = ctx.stripe.confirmPaymentWithDetails.mock.calls[0] as unknown as [string, string, Record<string, any>]
    expect(details.email).toBe('m@x.de')
    expect(details.billing).toMatchObject({ name: 'Max Muster', address: { country: 'US', line1: '1 Main St', postal_code: '10001', state: 'NY' } })
    expect(details.shipping).toMatchObject({ name: 'Erika Beschenkt', address: { country: 'DE', line1: 'Hauptstr. 1' } })
  })

  it('delivery: incomplete billing details → no billing; Stripe bills the shipping address', async () => {
    const event = confirmEvent({ billingDetails: { email: 'm@x.de', name: 'Max', address: wallet({ line1: '' }) } })
    await ctx.handlers.confirm(event)
    expect(event.paymentFailed).not.toHaveBeenCalled()
    expect(ctx.onCreatePayment.mock.calls[0][0]).not.toHaveProperty('billing')
    const [, , details] = ctx.stripe.confirmPaymentWithDetails.mock.calls[0] as unknown as [string, string, Record<string, any>]
    expect(details.billing).toMatchObject({ name: 'Erika Beschenkt', address: { country: 'DE' } })
    expect(details.shipping).toMatchObject({ name: 'Erika Beschenkt' })
  })

  it('delivery: no shipping address or no email → payment failed', async () => {
    const noShipping = confirmEvent({ shippingAddress: undefined })
    await ctx.handlers.confirm(noShipping)
    expect(noShipping.paymentFailed).toHaveBeenCalled()
    const noEmail = confirmEvent({ billingDetails: { ...billingDetails, email: undefined } })
    await ctx.handlers.confirm(noEmail)
    expect(noEmail.paymentFailed).toHaveBeenCalled()
    expect(ctx.onCreatePayment).not.toHaveBeenCalled()
  })

  it('pickup: the billing address is the order address; no shipping to Stripe', async () => {
    ctx.express.setPickup('pu1')
    await ctx.handlers.confirm(confirmEvent({ shippingAddress: undefined, shippingRate: undefined }))
    const input = ctx.onCreatePayment.mock.calls[0][0]
    expect(input.shipping).toMatchObject({ name: 'Max Muster', country: 'US', phone: '+43 660 1' })
    expect(input).not.toHaveProperty('billing')
    expect(input.shippingMethodId).toBe('pu1')
    const [, , details] = ctx.stripe.confirmPaymentWithDetails.mock.calls[0] as unknown as [string, string, Record<string, any>]
    expect(details.billing).toMatchObject({ name: 'Max Muster', phone: '+43 660 1', address: { country: 'US' } })
    expect(details).not.toHaveProperty('shipping')
  })
})
