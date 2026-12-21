// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import nunjucks from 'nunjucks'
import path from 'node:path'
import de from '../../i18n/translations/de_11ty'

const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.resolve(__dirname, '..')), { autoescape: true })
env.addFilter('trans', (key: string, params: Record<string, string> = {}) => {
  const value = key.split('.').reduce<any>((o, k) => o?.[k], de)
  return typeof value === 'string' ? value.replace(/\{\{(\w+)\}\}/g, (_, p) => params[p] ?? '') : key
})
env.addFilter('pageUrl', (id: string) => `/de/${id}/`)

const ctx = (settings: object, over: object = {}) => ({
  page: { lang: 'de' },
  coreConfig: {
    defaultLocale: 'de',
    preview: { enabled: false },
    tracking: { rules: [{ selector: 'a[href*="x</script>"]', event: 'e' }], locations: { header: 'h', footer: 'f', content: 'c' } },
  },
  cms: { de: { settings: { gtmId: 'GTM-TEST1', gtmMarketing: false, privacyPageId: 'privacy', ...settings } } },
  ...over,
})
const render = (tpl: string, c: object) => {
  const el = document.createElement('div')
  el.innerHTML = env.renderString(tpl, c)
  return el
}

describe('consent banner template', () => {
  const banner = (settings: object = {}) => render('{% include "core/components/consent-banner.njk" %}', ctx(settings))

  it('is a labelled region with equal accept/reject buttons and a privacy link', () => {
    const el = banner()
    const section = el.querySelector('section[data-consent]')!
    expect(section.getAttribute('aria-labelledby')).toBe('consent-title')
    expect(el.querySelector('#consent-title')!.tagName).toBe('H2')
    expect(el.querySelector('[data-consent-accept]')!.className).toBe(el.querySelector('[data-consent-reject]')!.className)
    expect(el.querySelector<HTMLAnchorElement>('.consent-banner__text a')!.getAttribute('href')).toBe('/de/privacy/')
    expect(el.querySelector('[data-consent-layer="settings"]')!.hasAttribute('hidden')).toBe(true)
    expect(el.querySelector('[role="status"][data-consent-status]')).not.toBeNull()
  })

  it('offers marketing only when the container has ad tags', () => {
    expect(banner().querySelector('[data-consent-category="marketing"]')).toBeNull()
    expect(banner().querySelector('[data-consent-marketing]')).toBeNull()
    const withAds = banner({ gtmMarketing: true })
    expect(withAds.querySelector('[data-consent-category="marketing"]')).not.toBeNull()
    expect(withAds.querySelector('[data-consent-marketing]')).not.toBeNull()
  })

  it('gives every checkbox a label and a description', () => {
    for (const box of Array.from(banner({ gtmMarketing: true }).querySelectorAll('input[type="checkbox"]'))) {
      expect(box.closest('div')!.querySelector(`label[for="${box.id}"]`)).not.toBeNull()
      expect(box.getAttribute('aria-describedby')).toBeTruthy()
    }
  })

  it('embeds the tracking rules as JSON that cannot close the script tag', () => {
    const json = banner().querySelector('#itsshops-tracking')!.textContent!
    expect(json).not.toContain('</script>')
    expect(JSON.parse(json).rules[0].selector).toBe('a[href*="x</script>"]')
  })
})

describe('consent-open partial', () => {
  const tpl = '{% include "core/partials/consent-open.njk" %}'
  it('renders a button only with a GTM id and outside preview', () => {
    expect(render(tpl, ctx({})).querySelector('button[data-consent-open]')).not.toBeNull()
    expect(render(tpl, ctx({ gtmId: null })).querySelector('button')).toBeNull()
    const preview = ctx({})
    preview.coreConfig.preview.enabled = true
    expect(render(tpl, preview).querySelector('button')).toBeNull()
  })
})

describe('clickToLoad macro', () => {
  it('renders a placeholder naming the provider, the privacy link and a labelled button — no iframe', () => {
    const el = render(
      '{% from "macros/click-to-load.njk" import clickToLoad with context %}{{ clickToLoad({ src: "https://maps.example/e", title: "Anfahrt", provider: "OpenStreetMap", ratio: "4 / 3" }) }}',
      ctx({}),
    )
    const box = el.querySelector<HTMLElement>('[data-click-to-load]')!
    expect(box.dataset.src).toBe('https://maps.example/e')
    expect(box.getAttribute('style')).toContain('4 / 3')
    expect(el.querySelector('iframe')).toBeNull()
    expect(el.querySelector('.click-to-load__notice')!.textContent).toContain('OpenStreetMap')
    expect(el.querySelector('.click-to-load__notice a')!.getAttribute('href')).toBe('/de/privacy/')
    expect(el.querySelector('button[data-click-to-load-button]')!.textContent).toBe('Inhalt laden: Anfahrt')
  })
})
