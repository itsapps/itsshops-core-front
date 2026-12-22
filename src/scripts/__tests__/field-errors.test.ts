// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CheckoutForm } from '../checkout-form.js'
import { initNewsletterSubscribe } from '../newsletter-subscribe.js'
import { initUserLogin } from '../user-login.js'
import { initUserRecover } from '../user-recover.js'
import { initUserRegister } from '../user-register.js'
import { initUserReset } from '../user-reset.js'

const control = (name: string) => document.querySelector<HTMLInputElement>(`[name="${name}"]`)!
const errorOf = (name: string) =>
  document.querySelector<HTMLElement>(`[data-field-error="${name}"], [data-checkout-error="${name}"]`)!

const field = (name: string, errorAttr = 'data-field-error') =>
  `<input name="${name}" id="${name}" aria-describedby="${name}-error"><span id="${name}-error" ${errorAttr}="${name}"></span>`

function renderForm(rootAttrs: string, fields: string[]): void {
  document.body.innerHTML = `
    <div ${rootAttrs}>
      <form novalidate>
        ${fields.map(name => field(name)).join('')}
        <div data-form-error hidden></div>
        <button type="submit" data-reset-submit></button>
      </form>
    </div>`
}

async function submit(): Promise<void> {
  document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  for (let i = 0; i < 3; i++) await new Promise(r => setTimeout(r, 0))
}

function expectInvalid(name: string, message: string): void {
  expect(control(name).getAttribute('aria-invalid')).toBe('true')
  expect(control(name).classList.contains('is-invalid')).toBe(true)
  expect(errorOf(name).textContent).toBe(message)
  expect(errorOf(name).hidden).toBe(false)
}

function expectValid(name: string): void {
  expect(control(name).hasAttribute('aria-invalid')).toBe(false)
  expect(control(name).classList.contains('is-invalid')).toBe(false)
  expect(errorOf(name).textContent).toBe('')
}

const respond = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

describe('newsletter form', () => {
  it('marks a wrong email, and clears it once corrected', async () => {
    renderForm('data-newsletter-subscribe data-t-error-email="E-Mail ungültig"', ['email'])
    initNewsletterSubscribe()
    await submit()
    expectInvalid('email', 'E-Mail ungültig')
    expect(document.activeElement).toBe(control('email'))

    respond(200, { ok: true })
    control('email').value = 'anna@example.com'
    await submit()
    expectValid('email')
  })
})

describe('user forms: errors from the server', () => {
  const cases = [
    { name: 'login', root: 'data-user-login', init: initUserLogin, fields: ['email', 'password'], wrong: 'password' },
    { name: 'recover', root: 'data-user-recover', init: initUserRecover, fields: ['email'], wrong: 'email' },
    { name: 'reset', root: 'data-user-reset', init: initUserReset, fields: ['password'], wrong: 'password' },
  ]

  it.each(cases)('$name marks and focuses the field, and clears it on the next submit', async ({ root, init, fields, wrong }) => {
    window.history.replaceState(null, '', '/?token_hash=abc')
    renderForm(root, fields)
    init()
    respond(400, { error: { message: 'x', details: { [wrong]: 'Falsch' } } })
    await submit()
    expectInvalid(wrong, 'Falsch')
    expect(document.activeElement).toBe(control(wrong))

    respond(500, { error: { message: 'Später' } })
    await submit()
    expectValid(wrong)
    expect(document.querySelector('[data-form-error]')!.textContent).toBe('Später')
  })
})

describe('register form', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div data-user-register data-fields="prename" data-t-error-prename="Vorname fehlt">
        <form novalidate>
          ${field('email')}
          <div data-register-field="prename" hidden>${field('prename')}</div>
          <div data-register-field="lastname" hidden>${field('lastname')}</div>
          ${field('password')}
          <button type="submit"></button>
        </form>
      </div>`
    initUserRegister()
  })

  it('announces only the shown optional fields as required, without making them invalid', () => {
    expect(control('prename').getAttribute('aria-required')).toBe('true')
    expect(control('lastname').hasAttribute('aria-required')).toBe(false)
    expect(document.querySelector('form')!.checkValidity()).toBe(true)
  })

  it('marks every wrong field and focuses the first', async () => {
    await submit()
    expectInvalid('prename', 'Vorname fehlt')
    expect(control('email').getAttribute('aria-invalid')).toBe('true')
    expect(control('lastname').hasAttribute('aria-invalid')).toBe(false)
    expect(document.activeElement).toBe(control('email'))

    control('prename').value = 'Anna'
    await submit()
    expectValid('prename')
  })
})

describe('checkout form', () => {
  const FIELDS = ['contactEmail', ...['prename', 'lastname', 'line1', 'zip', 'city', 'country'].map(f => `shipping.${f}`)]
  let form: CheckoutForm

  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn()
    document.body.innerHTML = `<form>${FIELDS.map(name => field(name, 'data-checkout-error')).join('')}</form>`
    form = new CheckoutForm(document.querySelector('form')!)
  })

  it('marks every missing field and focuses the first; focus reads it, so no live region', () => {
    form.showErrors(form.validate())
    for (const name of FIELDS) expect(control(name).getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(control('contactEmail'))
    expect(document.querySelectorAll('[aria-live]')).toHaveLength(0)
  })

  it('announces the error when the field already had focus (submitted with Enter)', () => {
    control('contactEmail').focus()
    form.showErrors(form.validate())
    expect(errorOf('contactEmail').getAttribute('aria-live')).toBe('polite')
    expect(document.querySelectorAll('[aria-live]')).toHaveLength(1)
  })

  it('clears a corrected field and keeps the others', () => {
    form.showErrors(form.validate())
    control('contactEmail').value = 'anna@example.com'
    form.showErrors(form.validate())
    expectValid('contactEmail')
    expect(control('shipping.zip').getAttribute('aria-invalid')).toBe('true')
    form.clearErrors()
    expect(document.querySelectorAll('[aria-invalid], .is-invalid, [aria-live]')).toHaveLength(0)
  })

  it('markError announces without moving focus', () => {
    control('shipping.city').focus()
    form.markError('shipping.country', 'Land fehlt')
    expectInvalid('shipping.country', 'Land fehlt')
    expect(errorOf('shipping.country').getAttribute('aria-live')).toBe('polite')
    expect(document.activeElement).toBe(control('shipping.city'))
  })
})
