import { describe, expect, it } from 'vitest'
import nunjucks from 'nunjucks'
import path from 'node:path'

const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.resolve(__dirname, '..')), { autoescape: true })
env.addFilter('stegaClean', (v: unknown) => v)
env.addFilter('ogLocale', (l: string) => l)
env.addFilter('imageUrl', () => 'https://img.test/x.jpg')
env.addFilter('trans', (k: string) => k)
env.addFilter('webSiteSchema', () => '<script type="application/ld+json">{"@type":"WebSite"}</script>')
env.addFilter('pageSchema', () => '<script type="application/ld+json">{"@type":"WebPage"}</script>')

// `getBundle` is an Eleventy shortcode, unknown to plain nunjucks: a no-op tag that reads its args.
class GetBundle {
  tags = ['getBundle']
  parse(parser: any, nodes: any) {
    const tok = parser.nextToken()
    parser.parseSignature(null, true)
    parser.advanceAfterBlockEnd(tok.value)
    return new nodes.Output(tok.lineno, tok.colno, [])
  }
}
env.addExtension('getBundle', new GetBundle())

const doc = (noindex: boolean) => ({ _id: 'p1', title: 'Gästemappe', seo: {}, noindex })
const ctx = (pageDoc: object, over: object = {}) => ({
  page: { lang: 'de', url: '/de/gaestemappe/' },
  pageDoc,
  coreConfig: { defaultLocale: 'de', locales: ['de', 'en'], baseUrl: 'https://example.test', doIndexPages: true },
  cms: {
    de: { settings: { siteTitle: 'Site' }, urlMap: { p1: '/de/gaestemappe/' } },
    en: { settings: { siteTitle: 'Site' }, urlMap: { p1: '/en/guest-folder/' } },
  },
  ...over,
})
const head = (c: object) =>
  env.renderString('{% include "core/head/seo.njk" %}\n{% include "core/head/schemas.njk" %}', c)

describe('head of an editor-hidden page', () => {
  it('a normal page: index,follow, canonical, hreflang, share tags, JSON-LD', () => {
    const html = head(ctx(doc(false)))
    expect(html).toContain('<meta name="robots" content="index,follow" />')
    expect(html).toContain('<link rel="canonical" href="https://example.test/de/gaestemappe/" />')
    expect(html).toContain('hreflang="en"')
    expect(html).toContain('hreflang="x-default"')
    expect(html).toContain('<meta property="og:title" content="Gästemappe" />')
    expect(html).toContain('"@type":"WebSite"')
    expect(html).toContain('"@type":"WebPage"')
  })

  it('a hidden page: noindex,nofollow, no canonical/hreflang/JSON-LD, share tags kept', () => {
    const html = head(ctx(doc(true)))
    expect(html).toContain('<meta name="robots" content="noindex,nofollow" />')
    expect(html).not.toContain('rel="canonical"')
    expect(html).not.toContain('hreflang')
    expect(html).not.toContain('application/ld+json')
    expect(html).toContain('<meta property="og:title" content="Gästemappe" />')
    expect(html).toContain('<meta name="twitter:title" content="Gästemappe" />')
  })

  it('a system page (front matter noindex) keeps its minimal head', () => {
    const html = head(ctx({}, { noindex: true }))
    expect(html).toContain('<meta name="robots" content="noindex,nofollow" />')
    expect(html).not.toContain('rel="canonical"')
    expect(html).not.toContain('og:title')
  })
})
