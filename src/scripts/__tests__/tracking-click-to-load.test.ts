// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { ItsshopsWindow } from '../consent-store.js'

const w = window as ItsshopsWindow

describe('click tracking', () => {
  let loaded = true
  beforeEach(async () => {
    vi.resetModules()
    loaded = true
    w.dataLayer = []
    w.itsshops = { gtm: { load: () => {}, isLoaded: () => loaded, gtag: () => {} } }
    document.body.innerHTML = `
      <script type="application/json" id="itsshops-tracking">${JSON.stringify({
        rules: [
          { selector: 'a[href^="tel:"]', event: 'phone_click' },
          { selector: 'a[href*="onepagebooking.com"]', event: 'booking_click', params: { source: 'site' } },
        ],
        locations: { header: 'kopf', footer: 'fusszeile', content: 'inhalt' },
      })}</script>
      <header><a id="tel" href="tel:+43123">  Call   us </a></header>
      <main><a id="book" href="https://onepagebooking.com/x"><span id="inner">Book</span></a>
        <button id="own" data-track="voucher_click">Voucher</button>
        <a id="other" href="/x">Other</a></main>
      <footer><a id="tel2" href="tel:+43123">${'x'.repeat(100)}</a></footer>`
    const m = await import('../tracking.js')
    m.initTracking()
  })
  const click = (id: string) => document.getElementById(id)!.click()

  it('pushes the first matching rule with link data and location names', () => {
    click('tel')
    expect(w.dataLayer!.at(-1)).toEqual({ event: 'phone_click', link_url: 'tel:+43123', link_text: 'Call us', link_location: 'kopf' })
    click('inner')
    expect(w.dataLayer!.at(-1)).toMatchObject({ event: 'booking_click', link_location: 'inhalt', source: 'site', link_text: 'Book' })
  })

  it('caps link_text at 80 characters, prefers data-track, ignores unmatched clicks', () => {
    click('tel2')
    expect((w.dataLayer!.at(-1) as { link_text: string }).link_text).toHaveLength(80)
    click('own')
    expect(w.dataLayer!.at(-1)).toMatchObject({ event: 'voucher_click', link_location: 'inhalt' })
    const n = w.dataLayer!.length
    click('other')
    expect(w.dataLayer!.length).toBe(n)
  })

  it('pushes nothing while GTM is not loaded', () => {
    loaded = false
    click('tel')
    expect(w.dataLayer).toEqual([])
  })
})

describe('click-to-load', () => {
  beforeEach(async () => {
    vi.resetModules()
    document.body.innerHTML = `
      <div class="click-to-load" data-click-to-load data-src="https://maps.example/embed?x=1" data-title="Anfahrt" data-allow="fullscreen" data-allowfullscreen>
        <div data-click-to-load-placeholder>
          <p>Notice</p>
          <button type="button" data-click-to-load-button>Load: Anfahrt</button>
        </div>
      </div>`
    const m = await import('../click-to-load.js')
    m.initClickToLoad()
  })

  it('has no iframe before the click', () => {
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('replaces the placeholder with the iframe on click and focuses it', () => {
    document.querySelector<HTMLButtonElement>('[data-click-to-load-button]')!.click()
    const iframe = document.querySelector('iframe')!
    expect(iframe.src).toBe('https://maps.example/embed?x=1')
    expect(iframe.title).toBe('Anfahrt')
    expect(iframe.getAttribute('allow')).toBe('fullscreen')
    expect(iframe.hasAttribute('allowfullscreen')).toBe(true)
    expect(document.querySelector('[data-click-to-load-placeholder]')).toBeNull()
    expect(document.activeElement).toBe(iframe)
    expect(document.querySelector('[data-click-to-load]')!.getAttribute('data-click-to-load-state')).toBe('loaded')
  })
})
