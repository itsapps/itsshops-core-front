// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import nunjucks from 'nunjucks'
import path from 'node:path'

const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.resolve(__dirname, '..')), { autoescape: true })
env.addFilter('trans', (key: string) => key)
env.addFilter('pageUrl', (id: string) => `/de/${id}/`)
env.addFilter('docById', (id: string) => ({ title: `Title ${id}` }))
env.addFilter('findById', (list: { _id: string }[], id: string) => list.find((x) => x._id === id))
env.addFilter('linkActiveState', (url: string) => (url === '/de/a/' ? 'aria-current="page"' : ''))

const internal = (id: string, extra: object = {}) => ({ linkType: 'internal', internal: { _id: id }, ...extra })
const system = { linkType: 'system', url: '/de/withdraw/', title: 'Withdraw' }
const external = { linkType: 'external', url: 'https://example.com/', title: 'External' }
const items = [
  internal('a', { children: [internal('b'), system, external] }),
  system,
  external,
  { linkType: 'submenu', title: 'More', children: [internal('c')] },
]

const ctx = (over: object = {}) => ({
  page: { lang: 'de', url: '/de/a/' },
  pageDoc: { _id: 'a' },
  coreConfig: {
    defaultLocale: 'de',
    locales: ['de', 'en'],
    manifest: {},
    features: { shop: { checkout: false } },
  },
  cms: {
    de: { homeUrl: '/de/', urlMap: { a: '/de/a/' }, menus: [{ _id: 'm', items }], settings: { siteTitle: 'Site', mainMenus: ['m'] } },
    en: { homeUrl: '/en/', urlMap: { a: '/en/a/' } },
  },
  ...over,
})
const render = (tpl: string, c: object = ctx()) => {
  const el = document.createElement('div')
  el.innerHTML = env.renderString(tpl, c)
  return el
}
const ids = (el: Element) => Array.from(el.querySelectorAll('[id]'), (x) => x.id)

describe('default header', () => {
  const el = render('{% include "overridable/header.njk" %}')

  it('renders every link type, in the menu and in a submenu', () => {
    const top = Array.from(el.querySelectorAll('.site-nav__link'), (a) => a.getAttribute('href'))
    expect(top).toEqual(['/de/a/', '/de/withdraw/', 'https://example.com/'])
    const sub = Array.from(el.querySelectorAll('.site-nav__sublink'), (a) => a.getAttribute('href'))
    expect(sub).toEqual(['/de/b/', '/de/withdraw/', 'https://example.com/', '/de/c/'])
  })

  it('points every toggle at an existing, unique id', () => {
    const all = ids(el)
    expect(new Set(all).size).toBe(all.length)
    const toggles = Array.from(el.querySelectorAll('[aria-controls]'))
    expect(toggles).toHaveLength(3)
    for (const toggle of toggles) expect(all).toContain(toggle.getAttribute('aria-controls'))
  })

  it('has no menu toggle and no nav without a main menu', () => {
    const c = ctx()
    c.cms.de.settings.mainMenus = []
    const empty = render('{% include "overridable/header.njk" %}', c)
    expect(empty.querySelector('[data-menu-toggle], #site-nav')).toBeNull()
  })
})

describe('header partials in an own header', () => {
  it('main-menu-list: unique ids when rendered twice with a prefix', () => {
    const list = '{% include "overridable/partials/main-menu-list.njk" %}'
    const all = ids(render(`${list}{% set _menuIdPrefix = "overlay-sub-" %}${list}`))
    expect(all).toHaveLength(4)
    expect(new Set(all).size).toBe(4)
  })

  const switcher = '{% include "overridable/partials/locale-switcher.njk" %}'
  it('locale-switcher: only the other locales by default', () => {
    const links = render(switcher).querySelectorAll('a')
    expect(Array.from(links, (a) => a.getAttribute('href'))).toEqual(['/en/a/'])
    expect(links[0].hasAttribute('aria-current')).toBe(false)
  })
  it('locale-switcher: all locales, the current one marked', () => {
    const links = Array.from(render(`{% set _localeSwitcherAll = true %}${switcher}`).querySelectorAll('a'))
    expect(links.map((a) => [a.lang, a.getAttribute('aria-current')])).toEqual([['de', 'true'], ['en', null]])
  })
  it('locale-switcher: falls back to the home page, nothing with one locale', () => {
    expect(render(switcher, ctx({ pageDoc: { _id: 'x' } })).querySelector('a')!.getAttribute('href')).toBe('/en/')
    const c = ctx()
    c.coreConfig.locales = ['de']
    expect(render(switcher, c).querySelector('nav')).toBeNull()
  })
})
