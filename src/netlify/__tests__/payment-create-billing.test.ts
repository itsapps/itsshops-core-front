import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Context } from '@netlify/functions'
import type { SanityCheckoutQueryResult, SanityShippingMethodResult } from '../types/checkout'

const fetchCheckoutData = vi.hoisted(() => vi.fn())
vi.mock('../services/sanity', () => ({
  fetchCheckoutData,
  createOrderMeta: vi.fn(),
  fetchOrderMeta: vi.fn(),
  countOrdersWithDiscountForEmail: vi.fn(),
}))
const createPaymentIntent = vi.hoisted(() => vi.fn())
vi.mock('../services/stripe', () => ({ createPaymentIntent, updatePaymentIntent: vi.fn() }))
vi.mock('../utils/logger', () => ({ log: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() } }))

import { createPaymentHandler } from '../functions/payment-create'
import { createOrderMeta } from '../services/sanity'

const handler = createPaymentHandler({ defaultLocale: 'de', features: { shop: {} } } as never)

const de = (value: string) => [{ language: 'de', value }]

const delivery: SanityShippingMethodResult = {
  _id: 'dpd-de', title: de('DPD'), methodType: 'delivery', pickupFee: null, freeShippingThreshold: null,
  taxCategoryCode: null, rates: [{ maxWeight: 100, price: 700 }], packagingGroups: null,
}

const data: SanityCheckoutQueryResult = {
  variants: [{
    _id: 'v1', status: 'active', kind: 'wine', title: de('Blaufränkisch'), sku: null, price: 11900,
    weight: 1300, stock: null, productId: 'p1', taxCategoryCode: 'wine', productTitle: de('Blaufränkisch'),
    productWeight: null, productPrice: null, productTaxCategoryCode: null,
    wine: { vintage: '2022', volume: 750 }, options: null, bundleItems: null,
  }],
  taxCountry: { countryCode: 'DE', rules: [{ taxCategoryCode: 'wine', rate: 19 }] },
  shippingMethods: [delivery],
  pickupTaxCountries: [],
  shopSettings: {
    defaultCountryCode: 'AT', freeShippingCalculation: 'beforeDiscount', defaultTaxCategoryCode: 'wine',
    orderNumberPrefix: null, invoiceNumberPrefix: null, lastInvoiceNumber: 0,
  },
  supportedCountries: [{ countryCode: 'AT' }, { countryCode: 'DE' }],
  categories: [],
  codeDiscount: null,
  automaticDiscounts: [],
}

const shipping = { name: 'Erika Beschenkt', line1: 'Hauptstr. 1', zip: '80331', city: 'München', country: 'DE' }
// A billing country outside the shop's tax countries (it only goes on the invoice).
const billing = { name: 'Max Muster', phone: '+1 555 0100', line1: '1 Main St', zip: '10001', city: 'New York', country: 'US', state: 'NY' }

async function call(address: Record<string, unknown>) {
  const res = await handler(new Request('https://shop.example/api/payment/create', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      cart: { items: [{ variantId: 'v1', quantity: 1 }] }, locale: 'de', createPayment: true,
      shippingMethodId: 'dpd-de', address,
    }),
  }), {} as Context)
  return { status: res.status, body: await res.json() }
}

describe('payment-create — delivery billing address', () => {
  beforeEach(() => {
    fetchCheckoutData.mockReset().mockResolvedValue(data)
    vi.mocked(createOrderMeta).mockReset()
    createPaymentIntent.mockReset().mockResolvedValue({ id: 'pi_1', client_secret: 'pi_1_secret_x' })
  })

  it('stores a differing billing address (any country) next to the shipping address; VAT follows delivery', async () => {
    const { status, body } = await call({ shipping, billing, contactEmail: 'm@x.de' })
    expect(status).toBe(200)
    expect(body.totals.vatBreakdown.map((v: { rate: number }) => v.rate)).toEqual([19])
    const meta = vi.mocked(createOrderMeta).mock.calls[0][1]
    expect(meta.customer.shippingAddress).toMatchObject({ name: 'Erika Beschenkt', country: 'DE' })
    expect(meta.customer.billingAddress).toMatchObject({ name: 'Max Muster', country: 'US', city: 'New York' })
  })

  it('without a billing address the shipping address is billed', async () => {
    await call({ shipping, contactEmail: 'm@x.de' })
    const meta = vi.mocked(createOrderMeta).mock.calls[0][1]
    expect(meta.customer.billingAddress).toMatchObject({ name: 'Erika Beschenkt', country: 'DE' })
  })
})
