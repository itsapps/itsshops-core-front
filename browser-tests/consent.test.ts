/**
 * Consent banner + GTM after consent + click tracking, in a real Chrome.
 * What jsdom can't check: layout (focus not obscured, WCAG 2.2 2.4.11), real keyboard focus,
 * network requests, cookies, reloads. Contract: ui-contracts.md → "Consent banner".
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import type { Browser } from 'puppeteer-core'
import type { Server } from 'node:http'
import {
  buildSite, serve, launch, openPage, chromePath, cleanup, wait, focused, bannerVisible, dataLayer,
} from './fixture'

const chrome = chromePath()
const skip = chrome ? false : 'no Chrome found — set CHROME_PATH'
let browser: Browser, server: Server, base: string, dir: string

const GTM = 'googletagmanager.com/gtm.js?id=GTM-TEST1'
const stored = (page: import('puppeteer-core').Page) => page.evaluate(() => localStorage.getItem('itsshops:consent'))

before(async () => {
  if (skip) return
  dir = await buildSite({ marketing: true })
  ;({ server, base } = await serve(dir))
  browser = await launch(chrome!)
})
after(async () => {
  await browser?.close()
  server?.close()
  if (dir) cleanup(dir)
})

test('first visit: banner shown, nothing from Google, empty dataLayer', { skip }, async () => {
  const t = await openPage(browser, base)
  assert.ok(await bannerVisible(t.page))
  assert.deepEqual(t.external, [])
  assert.deepEqual(await dataLayer(t.page), [])
  assert.deepEqual(t.errors, [])
  await t.close()
})

test('keyboard: skip link first, then the banner', { skip }, async () => {
  const t = await openPage(browser, base)
  await t.page.keyboard.press('Tab')
  assert.equal(await focused(t.page), 'a.skip-link')
  await t.page.keyboard.press('Tab')
  const inBanner = await t.page.evaluate(() => !!document.activeElement?.closest('#consent-banner'))
  assert.ok(inBanner, `second Tab stop: ${await focused(t.page)}`)
  await t.close()
})

test('reject: closes, focus to main, nothing loads, stays closed after reload', { skip }, async () => {
  const t = await openPage(browser, base)
  await t.page.click('[data-consent-layer=main] [data-consent-reject]')
  await wait(100)
  assert.equal(await bannerVisible(t.page), false)
  assert.equal(await focused(t.page), 'main#main')
  assert.match((await stored(t.page)) ?? '', /"statistics":false,"marketing":false/)
  await t.page.reload({ waitUntil: 'networkidle0' })
  assert.equal(await bannerVisible(t.page), false)
  assert.deepEqual(t.external, [])
  await t.close()
})

test('reopen from the footer: settings layer with the stored choice, Escape returns focus', { skip }, async () => {
  const t = await openPage(browser, base)
  await t.page.click('[data-consent-layer=main] [data-consent-reject]')
  await t.page.focus('.consent-open')
  await t.page.keyboard.press('Enter')
  await wait(100)
  assert.ok(await bannerVisible(t.page))
  assert.equal(await focused(t.page), 'h2#consent-settings-title.consent-banner__title')
  assert.equal(await t.page.$eval('#consent-statistics', (b) => (b as HTMLInputElement).checked), false)
  await t.page.keyboard.press('Escape')
  await wait(100)
  assert.equal(await bannerVisible(t.page), false)
  assert.equal(await focused(t.page), 'button.consent-open')
  await t.close()
})

test('Escape does not dismiss the first-visit banner', { skip }, async () => {
  const t = await openPage(browser, base)
  await t.page.keyboard.press('Tab')
  await t.page.keyboard.press('Tab')
  await t.page.keyboard.press('Escape')
  assert.ok(await bannerVisible(t.page))
  await t.close()
})

test('statistics only: consent default before gtm.js, ads stay denied, clicks tracked', { skip }, async () => {
  const t = await openPage(browser, base)
  // no tracking before consent
  await t.page.$eval('#tel', (a) => { a.addEventListener('click', (e) => e.preventDefault()); (a as HTMLElement).click() })
  assert.ok(!JSON.stringify(await dataLayer(t.page)).includes('phone_click'))

  await t.page.click('[data-consent-layer=main] [data-consent-settings]')
  await wait(100)
  assert.equal(await focused(t.page), 'h2#consent-settings-title.consent-banner__title')
  await t.page.click('label[for=consent-statistics]')
  await t.page.click('[data-consent-save]')
  await wait(300)

  assert.ok(t.external.some((u) => u.includes(GTM)), t.external.join(' '))
  assert.ok(t.external.every((u) => u.includes('googletagmanager.com')), t.external.join(' '))
  const layer = await dataLayer(t.page)
  const iDefault = layer.findIndex((e) => Array.isArray(e) && e[0] === 'consent' && e[1] === 'default')
  const iUpdate = layer.findIndex((e) => Array.isArray(e) && e[0] === 'consent' && e[1] === 'update')
  const iStart = layer.findIndex((e) => e?.event === 'gtm.js')
  assert.ok(iDefault === 0 && iUpdate > iDefault && iStart > iUpdate, JSON.stringify(layer))
  assert.deepEqual(layer[iDefault][2], {
    analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
  })
  assert.deepEqual(layer[iUpdate][2], {
    analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
  })

  const n = (await dataLayer(t.page)).length
  await t.page.$eval('#tel', (a) => (a as HTMLElement).click())
  await t.page.$eval('#plain', (a) => { a.addEventListener('click', (e) => e.preventDefault()); (a as HTMLElement).click() })
  const added = (await dataLayer(t.page)).slice(n)
  assert.deepEqual(added, [{ event: 'phone_click', link_url: 'tel:+43123456', link_text: 'Anrufen', link_location: 'content' }])
  assert.deepEqual(t.errors, [])
  await t.close()
})

test('withdrawing consent deletes Google cookies and storage, and reloads', { skip }, async () => {
  const t = await openPage(browser, base)
  await t.page.click('[data-consent-layer=main] [data-consent-accept]')
  await wait(200)
  await t.page.evaluate(() => { document.cookie = '_ga=GA1.1.1.1; path=/'; document.cookie = '_ga_ABC=GS1; path=/'; document.cookie = 'keep=1; path=/'; localStorage.setItem('_gcl_ls', '{}'); localStorage.setItem('keep', '1') })
  await t.page.click('.consent-open')
  await wait(100)
  await t.page.click('label[for=consent-statistics]')
  const reloaded = t.page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 5000 }).then(() => true, () => false)
  await t.page.click('[data-consent-save]')
  assert.ok(await reloaded, 'page reloads')
  assert.equal(await t.page.evaluate(() => document.cookie), 'keep=1')
  assert.deepEqual(await t.page.evaluate(() => Object.keys(localStorage).sort()), ['itsshops:consent', 'keep'])
  assert.match((await stored(t.page)) ?? '', /"statistics":false,"marketing":true/)
  await t.close()
})

// WCAG 2.2 2.4.11: a focused element must not be hidden by the banner — also the footer's last
// links, where the page can't scroll any further (found in a browser check, 2026-12).
for (const [width, height] of [[1280, 800], [375, 667]] as const) {
  test(`focus not obscured by the banner at ${width}px`, { skip }, async () => {
    const t = await openPage(browser, base, width, height)
    const covered: string[] = []
    let footerStops = 0
    for (let i = 0; i < 60; i++) {
      await t.page.keyboard.press('Tab')
      await wait(50) // reduced motion (fixture): the focus scroll jumps
      const s = await t.page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null
        if (!el || el.closest('#consent-banner') || el === document.body) return null
        const r = el.getBoundingClientRect()
        const top = document.querySelector('#consent-banner')!.getBoundingClientRect().top
        return { name: el.textContent?.trim().slice(0, 30) ?? '', bottom: r.bottom, top, footer: !!el.closest('footer'), last: el.matches('.consent-open') }
      })
      if (!s) continue
      if (s.footer) footerStops++
      if (s.bottom > s.top + 1) covered.push(`${s.name}: bottom ${Math.round(s.bottom)} > banner top ${Math.round(s.top)}`)
      if (s.last) break
    }
    assert.ok(footerStops >= 2, 'reached the footer')
    assert.deepEqual(covered, [])
    await t.close()
  })
}
