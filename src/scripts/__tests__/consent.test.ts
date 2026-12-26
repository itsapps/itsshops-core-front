// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { CONSENT_KEY, CONSENT_MAX_AGE_MS, CONSENT_VERSION, readConsent, writeConsent } from '../consent-store.js'
import type { ItsshopsWindow } from '../consent-store.js'

const w = window as ItsshopsWindow
const root = document.documentElement

function setHtml(attrs: Record<string, string> = {}) {
  for (const a of Array.from(root.attributes)) if (a.name !== 'lang') root.removeAttribute(a.name)
  root.removeAttribute('style')
  for (const [k, v] of Object.entries(attrs)) root.setAttribute(k, v)
}

/** The banner as core/components/consent-banner.njk renders it (marketing offered). */
function renderBanner(marketing = true) {
  document.head.innerHTML = ''
  document.body.innerHTML = `
    <a href="#main" class="skip-link">Skip</a>
    <section id="consent-banner" data-consent aria-labelledby="consent-title" ${marketing ? 'data-consent-marketing' : ''}>
      <div data-consent-layer="main">
        <h2 id="consent-title" data-consent-heading tabindex="-1">T</h2>
        <button type="button" data-consent-accept>Accept</button>
        <button type="button" data-consent-reject>Reject</button>
        <button type="button" data-consent-settings aria-expanded="false" aria-controls="consent-settings">Settings</button>
      </div>
      <div id="consent-settings" data-consent-layer="settings" hidden>
        <h2 id="consent-settings-title" data-consent-heading tabindex="-1">S</h2>
        <input type="checkbox" data-consent-category="statistics">
        ${marketing ? '<input type="checkbox" data-consent-category="marketing">' : ''}
        <button type="button" data-consent-save>Save</button>
      </div>
    </section>
    <div role="status" data-consent-status data-saved-text="Saved"></div>
    <main id="main" tabindex="-1"><button type="button" data-consent-open>Cookie settings</button></main>`
}

const gtmScripts = () => Array.from(document.head.querySelectorAll<HTMLScriptElement>('script[src*="googletagmanager"]'))
/** dataLayer entries as plain arrays (gtag pushes `arguments`). */
const layer = () => (w.dataLayer ?? []).map((e) => (typeof e === 'object' && e && 'length' in (e as object) ? Array.from(e as ArrayLike<unknown>) : e))

async function runInline() {
  vi.resetModules()
  await import('../inline/consent.js')
}
async function initBanner() {
  const m = await import('../consent.js')
  m.initConsent()
  return m
}

beforeEach(() => {
  localStorage.clear()
  delete w.dataLayer
  delete w.itsshops
  setHtml()
  renderBanner()
})
afterEach(() => { vi.restoreAllMocks() })

describe('consent store', () => {
  it('reads back a written choice', () => {
    writeConsent({ statistics: true, marketing: false })
    expect(readConsent()).toEqual({ statistics: true, marketing: false })
  })

  it('treats an expired, future-dated, other-version or broken entry as no choice', () => {
    const now = Date.now()
    writeConsent({ statistics: true, marketing: true }, now - CONSENT_MAX_AGE_MS - 1)
    expect(readConsent(now)).toBeNull()
    writeConsent({ statistics: true, marketing: true }, now + 60_000)
    expect(readConsent(now)).toBeNull()
    localStorage.setItem(CONSENT_KEY, JSON.stringify({ v: CONSENT_VERSION + 1, at: now, statistics: true, marketing: true }))
    expect(readConsent(now)).toBeNull()
    localStorage.setItem(CONSENT_KEY, '{nope')
    expect(readConsent(now)).toBeNull()
  })
})

describe('inline consent script', () => {
  it('does nothing without a GTM id', async () => {
    await runInline()
    expect(root.hasAttribute('data-consent-state')).toBe(false)
    expect(w.itsshops).toBeUndefined()
  })

  it('loads nothing from Google without a choice and marks the banner pending', async () => {
    setHtml({ 'data-gtm-id': 'GTM-TEST1', 'data-gtm-marketing': '' })
    await runInline()
    expect(root.getAttribute('data-consent-state')).toBe('pending')
    expect(gtmScripts()).toHaveLength(0)
    expect(w.dataLayer).toBeUndefined()
  })

  it('loads nothing after a stored "declined"', async () => {
    setHtml({ 'data-gtm-id': 'GTM-TEST1' })
    writeConsent({ statistics: false, marketing: false })
    await runInline()
    expect(root.hasAttribute('data-consent-state')).toBe(false)
    expect(gtmScripts()).toHaveLength(0)
  })

  it('with a stored choice: consent default denied, then update, then gtm.js', async () => {
    setHtml({ 'data-gtm-id': 'GTM-TEST1', 'data-gtm-marketing': '' })
    writeConsent({ statistics: true, marketing: false })
    await runInline()
    const l = layer()
    expect(l[0]).toEqual(['consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }])
    expect(l[1]).toEqual(['consent', 'update', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }])
    expect(l[2]).toMatchObject({ event: 'gtm.js' })
    expect(gtmScripts().map((s) => s.src)).toEqual(['https://www.googletagmanager.com/gtm.js?id=GTM-TEST1'])
  })

  it('never grants marketing when the container has no ad tags', async () => {
    setHtml({ 'data-gtm-id': 'GTM-TEST1' })
    writeConsent({ statistics: true, marketing: true })
    await runInline()
    expect(layer()[1]).toEqual(['consent', 'update', expect.objectContaining({ ad_storage: 'denied' })])
  })

  it('adds the GTM environment parameters when both are set', async () => {
    setHtml({ 'data-gtm-id': 'GTM-TEST1', 'data-gtm-auth': 'abc', 'data-gtm-preview': 'env-3' })
    writeConsent({ statistics: true, marketing: false })
    await runInline()
    expect(gtmScripts()[0].src).toBe('https://www.googletagmanager.com/gtm.js?id=GTM-TEST1&gtm_auth=abc&gtm_preview=env-3&gtm_cookies_win=x')
  })

  it('track() pushes only once GTM is loaded', async () => {
    setHtml({ 'data-gtm-id': 'GTM-TEST1' })
    await runInline()
    w.itsshops!.track!('contact_form_submit')
    expect(w.dataLayer).toBeUndefined()
    w.itsshops!.gtm!.load({ statistics: true, marketing: false })
    w.itsshops!.track!('contact_form_submit', { form: 'x' })
    expect(w.dataLayer!.at(-1)).toEqual({ event: 'contact_form_submit', form: 'x' })
  })
})

describe('consent banner', () => {
  beforeEach(() => { setHtml({ 'data-gtm-id': 'GTM-TEST1', 'data-gtm-marketing': '' }) })

  it('accept all: stores the choice, loads GTM, closes, moves focus to main, announces', async () => {
    await runInline()
    await initBanner()
    const events: unknown[] = []
    window.addEventListener('itsshops:consent', (e) => events.push((e as CustomEvent).detail), { once: true })
    document.querySelector<HTMLButtonElement>('[data-consent-accept]')!.click()
    expect(readConsent()).toEqual({ statistics: true, marketing: true })
    expect(gtmScripts()).toHaveLength(1)
    expect(root.hasAttribute('data-consent-state')).toBe(false)
    expect(document.activeElement?.id).toBe('main')
    expect(document.querySelector('[data-consent-status]')!.textContent).toBe('Saved')
    expect(events).toEqual([{ statistics: true, marketing: true }])
  })

  it('sets the banner height on <html> while visible (room for focus, WCAG 2.4.11), clears it after', async () => {
    await runInline()
    await initBanner()
    expect(root.style.getPropertyValue('--consent-banner-height')).toMatch(/^\d+px$/)
    document.querySelector<HTMLButtonElement>('[data-consent-reject]')!.click()
    expect(root.style.getPropertyValue('--consent-banner-height')).toBe('')
  })

  it('reject: stores "declined" and loads nothing', async () => {
    await runInline()
    await initBanner()
    document.querySelector<HTMLButtonElement>('[data-consent-reject]')!.click()
    expect(readConsent()).toEqual({ statistics: false, marketing: false })
    expect(gtmScripts()).toHaveLength(0)
  })

  it('settings layer: saves the checked categories only', async () => {
    await runInline()
    await initBanner()
    document.querySelector<HTMLButtonElement>('[data-consent-settings]')!.click()
    expect(document.querySelector<HTMLElement>('[data-consent-layer="settings"]')!.hidden).toBe(false)
    expect(document.querySelector('[data-consent-settings]')!.getAttribute('aria-expanded')).toBe('true')
    expect(document.querySelector('[data-consent]')!.getAttribute('aria-labelledby')).toBe('consent-settings-title')
    document.querySelector<HTMLInputElement>('[data-consent-category="statistics"]')!.checked = true
    document.querySelector<HTMLButtonElement>('[data-consent-save]')!.click()
    expect(readConsent()).toEqual({ statistics: true, marketing: false })
  })

  it('reopens on the settings layer with the current choice, Escape closes back to the opener', async () => {
    writeConsent({ statistics: false, marketing: false })
    await runInline()
    await initBanner()
    const opener = document.querySelector<HTMLButtonElement>('[data-consent-open]')!
    opener.focus()
    opener.click()
    expect(root.getAttribute('data-consent-state')).toBe('open')
    expect(document.activeElement?.id).toBe('consent-settings-title')
    expect(document.querySelector<HTMLInputElement>('[data-consent-category="statistics"]')!.checked).toBe(false)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(root.hasAttribute('data-consent-state')).toBe(false)
    expect(document.activeElement).toBe(opener)
  })

  it('Escape does not dismiss the first-visit banner', async () => {
    await runInline()
    await initBanner()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(root.getAttribute('data-consent-state')).toBe('pending')
  })

  it('withdrawing a category updates consent, deletes Google cookies and storage, and reloads', async () => {
    writeConsent({ statistics: true, marketing: true })
    await runInline()
    const reload = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, hostname: 'localhost', reload } as Location)
    document.cookie = '_ga=GA1.1.1; path=/'
    document.cookie = 'keep=1; path=/'
    localStorage.setItem('_gcl_ls', '{}')
    localStorage.setItem('keep', '1')
    const m = await initBanner()
    expect(m).toBeTruthy()
    document.querySelector<HTMLButtonElement>('[data-consent-reject]')!.click()
    expect(layer().at(-1)).toEqual(['consent', 'update', expect.objectContaining({ analytics_storage: 'denied', ad_storage: 'denied' })])
    expect(document.cookie).not.toContain('_ga=')
    expect(document.cookie).toContain('keep=1')
    expect(localStorage.getItem('_gcl_ls')).toBeNull()
    expect(localStorage.getItem('keep')).toBe('1')
    expect(readConsent()).toEqual({ statistics: false, marketing: false })
    expect(reload).toHaveBeenCalledOnce()
  })
})
