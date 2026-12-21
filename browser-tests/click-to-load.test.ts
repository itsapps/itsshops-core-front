/**
 * Click-to-load embeds in a real Chrome: nothing is fetched before the click, the box keeps its
 * size, focus moves into the loaded iframe. Contract: ui-contracts.md → "Click-to-load".
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import type { Browser } from 'puppeteer-core'
import type { Server } from 'node:http'
import { buildSite, serve, launch, openPage, chromePath, cleanup, wait } from './fixture'

const chrome = chromePath()
const skip = chrome ? false : 'no Chrome found — set CHROME_PATH'
let browser: Browser, server: Server, base: string, dir: string

before(async () => {
  if (skip) return
  dir = await buildSite()
  ;({ server, base } = await serve(dir))
  browser = await launch(chrome!)
})
after(async () => {
  await browser?.close()
  server?.close()
  if (dir) cleanup(dir)
})

test('loads the iframe only after the click, keeps the box size, moves focus into it', { skip }, async () => {
  const t = await openPage(browser, base)
  await t.page.click('[data-consent-layer=main] [data-consent-reject]') // consent is unrelated
  assert.equal(await t.page.$('[data-click-to-load] iframe'), null)
  assert.ok(!t.local.includes('/embed.html'), 'embed not fetched before the click')

  const box = () => t.page.$eval('[data-click-to-load]', (el) => {
    const r = el.getBoundingClientRect()
    return { w: Math.round(r.width), h: Math.round(r.height) }
  })
  const before = await box()
  assert.equal(before.h, Math.round(before.w * 3 / 4), 'ratio 4 / 3')
  const label = await t.page.$eval('[data-click-to-load-button]', (b) => b.textContent ?? '')
  assert.match(label, /Anfahrt/)

  await t.page.focus('[data-click-to-load-button]')
  await t.page.keyboard.press('Enter')
  await wait(300)

  const iframe = await t.page.$eval('[data-click-to-load] iframe', (f) => ({
    src: f.getAttribute('src'), title: f.title, referrer: f.referrerPolicy,
  }))
  assert.deepEqual(iframe, { src: '/embed.html', title: 'Anfahrt', referrer: 'strict-origin-when-cross-origin' })
  assert.ok(t.local.includes('/embed.html'), 'embed fetched after the click')
  assert.deepEqual(await box(), before, 'no layout shift')
  assert.equal(await t.page.evaluate(() => document.activeElement?.tagName), 'IFRAME')
  assert.equal(await t.page.$('[data-click-to-load-placeholder]'), null)
  assert.deepEqual(t.external, [])
  assert.deepEqual(t.errors, [])
  await t.close()
})
