// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import nunjucks from 'nunjucks'
import path from 'node:path'

const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.resolve(__dirname, '..')), { autoescape: true })
env.addFilter('trans', (key: string) => key)
env.addFilter('countryList', () => [{ code: 'AT', name: 'Österreich' }])

const context = {
  page: { lang: 'de' },
  coreConfig: {
    defaultLocale: 'de',
    baseUrl: 'https://shop.example',
    stripe: {},
    units: { price: {} },
    features: { shop: { coupons: true }, users: { registrationFields: ['prename', 'address'] }, newsletter: {} },
  },
  cms: { de: {} },
}

const REQUIRED_ADDRESS = ['prename', 'lastname', 'line1', 'zip', 'city', 'country']

// Template → fields announced as required in the markup.
const FORMS: Record<string, string[]> = {
  'checkout.njk': ['contactEmail', ...['shipping', 'billing'].flatMap(p => REQUIRED_ADDRESS.map(f => `${p}.${f}`))],
  'order/order-withdraw.njk': ['name', 'orderNumber', 'email'],
  'user/user-login.njk': ['email', 'password'],
  'user/user-register.njk': ['email', 'password'], // the optional ones: user-register.ts
  'user/user-recover.njk': ['email'],
  'user/user-reset.njk': ['password'],
  'newsletter/newsletter-form.njk': ['email'],
}

it('checkout.njk links the coupon error to its input', () => {
  const root = document.createElement('div')
  root.innerHTML = env.render('core/components/checkout.njk', context)
  const errorId = root.querySelector('[data-checkout-coupon-error]')!.id
  expect(errorId).not.toBe('')
  expect(root.querySelector('[data-checkout-coupon-input]')!.getAttribute('aria-describedby')).toBe(errorId)
})

describe.each(Object.entries(FORMS))('%s', (template, required) => {
  const root = document.createElement('div')
  root.innerHTML = env.render(`core/components/${template}`, context)
  const form = root.querySelector('form')!

  it('is not invalid when rendered empty', () => {
    expect(form.checkValidity()).toBe(true)
    expect(form.querySelectorAll('[required], [aria-invalid]')).toHaveLength(0)
  })

  it('announces the required fields', () => {
    const names = Array.from(form.querySelectorAll('[aria-required="true"]'), el => el.getAttribute('name'))
    expect(names.sort()).toEqual([...required].sort())
  })

  it('links every error element to its field', () => {
    const errors = Array.from(form.querySelectorAll<HTMLElement>('[data-field-error], [data-checkout-error]'))
    expect(errors.length).toBeGreaterThan(0)
    for (const el of errors) {
      const field = el.dataset.fieldError ?? el.dataset.checkoutError
      expect(form.querySelector(`[name="${field}"]`)!.getAttribute('aria-describedby')).toBe(el.id)
    }
    for (const el of form.querySelectorAll('[aria-describedby]')) {
      expect(root.querySelectorAll(`[id="${el.getAttribute('aria-describedby')}"]`)).toHaveLength(1)
    }
  })
})
