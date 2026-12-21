import { describe, expect, it } from 'vitest'
import { buildLlmsTxt, buildSitemaps } from '../resolver'

const base = 'https://example.test'
const config = {
  defaultLocale: 'de',
  locales: ['de', 'en'],
  baseUrl: base,
  doIndexPages: true,
  features: { shop: { enabled: false, category: false }, blog: true },
} as any

const page = (id: string, locale: string, slug: string, over: object = {}) => ({
  _id: id, _type: 'page', _updatedAt: '2026-12-01', title: `${id} ${locale}`,
  url: slug ? `/${locale}/${slug}/` : `/${locale}/`, locale, noindex: false, ...over,
})
const post = (id: string, locale: string, over: object = {}) => ({
  _id: id, _type: 'post', _updatedAt: '2026-12-01', title: `${id} ${locale}`,
  url: `/${locale}/blog/${id}/`, locale, noindex: false, ...over,
})

function cms({ hidePage = false, hidePost = false, hideHome = false } = {}) {
  const locale = (l: string) => {
    const pages = [
      page('home', l, '', { noindex: hideHome }),
      page('about', l, 'about'),
      page('guests', l, 'guests', { noindex: hidePage }),
    ]
    const posts = [post('news', l), post('staff', l, { noindex: hidePost })]
    const urlMap = Object.fromEntries([...pages, ...posts].map(d => [d._id, d.url]))
    return { pages, posts, urlMap, homeUrl: `/${l}/`, settings: { siteTitle: 'Site' }, shopUrl: '#', categories: [] }
  }
  return { de: locale('de'), en: locale('en') } as any
}

const sitemapUrls = (c: any) =>
  Object.fromEntries(buildSitemaps(c, config).map(s => [s.permalink, s.entries.map(e => e.url)]))

describe('buildSitemaps', () => {
  it('lists every page and post when none is hidden, with the other locale as alternate', () => {
    const maps = buildSitemaps(cms(), config)
    expect(sitemapUrls(cms())).toEqual({
      '/sitemap-pages.xml': [`${base}/de/`, `${base}/de/about/`, `${base}/de/guests/`],
      '/sitemap-posts.xml': [`${base}/de/blog/news/`, `${base}/de/blog/staff/`],
    })
    expect(maps[0].entries[1].alternates).toEqual([
      { locale: 'de', url: `${base}/de/about/` },
      { locale: 'en', url: `${base}/en/about/` },
    ])
  })

  it('leaves out a hidden page and a hidden post', () => {
    expect(sitemapUrls(cms({ hidePage: true, hidePost: true }))).toEqual({
      '/sitemap-pages.xml': [`${base}/de/`, `${base}/de/about/`],
      '/sitemap-posts.xml': [`${base}/de/blog/news/`],
    })
  })
})

describe('buildLlmsTxt', () => {
  it('lists Home, every other page and the other-language home when none is hidden', () => {
    const txt = buildLlmsTxt(cms(), config)
    expect(txt).toContain(`- [Home](${base}/de/)`)
    expect(txt).toContain(`- [about de](${base}/de/about/)`)
    expect(txt).toContain(`- [guests de](${base}/de/guests/)`)
    expect(txt).toContain(`## Optional\n\n- [EN version](${base}/en/)`)
  })

  it('leaves out a hidden page', () => {
    const txt = buildLlmsTxt(cms({ hidePage: true }), config)
    expect(txt).not.toContain('/de/guests/')
    expect(txt).toContain(`- [about de](${base}/de/about/)`)
  })

  it('a hidden home page drops the Home line and the other-language links', () => {
    const txt = buildLlmsTxt(cms({ hideHome: true }), config)
    expect(txt).not.toContain('[Home]')
    expect(txt).not.toContain('## Optional')
    expect(txt).toContain(`## Pages\n\n- [about de](${base}/de/about/)`)
  })
})
