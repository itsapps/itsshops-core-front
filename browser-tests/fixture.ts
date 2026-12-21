/**
 * Browser-test fixture: a one-page site rendered from core's own templates, CSS and client
 * scripts (no customer build, no Sanity), served on localhost, driven with the local Chrome.
 *
 * Nothing leaves the machine: every request to another host is answered here with an empty body
 * and recorded, so a test can assert what *would* have been loaded (e.g. gtm.js).
 */
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { build } from 'esbuild'
import nunjucks from 'nunjucks'
import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import de from '../src/i18n/translations/de_11ty'

const ROOT = path.resolve(import.meta.dirname, '..')
const SRC = path.join(ROOT, 'src')

/** Chrome to drive: CHROME_PATH, else the usual install locations. Null → tests are skipped. */
export function chromePath(): string | null {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean) as string[]
  return candidates.find((p) => existsSync(p)) ?? null
}

const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.join(SRC, 'templates')), { autoescape: true })
env.addFilter('trans', (key: string, params: Record<string, string> = {}) => {
  const value = key.split('.').reduce<any>((o, k) => o?.[k], de)
  return typeof value === 'string' ? value.replace(/\{\{(\w+)\}\}/g, (_, p) => params[p] ?? '') : key
})
env.addFilter('pageUrl', (id: string) => `/de/${id}/`)

export interface SiteOptions {
  /** settings.gtmMarketing */
  marketing?: boolean
}

/** Renders the page and bundles the scripts into a temp dir; returns the dir. */
export async function buildSite(opts: SiteOptions = {}): Promise<string> {
  const dir = mkdtempSync(path.join(tmpdir(), 'itsshops-browser-'))
  const ctx = {
    page: { lang: 'de' },
    coreConfig: {
      defaultLocale: 'de',
      preview: { enabled: false },
      tracking: {
        rules: [
          { selector: 'a[href^="tel:"]', event: 'phone_click' },
          { selector: 'a[href^="mailto:"]', event: 'email_click' },
        ],
        locations: { header: 'header', footer: 'footer', content: 'content' },
      },
    },
    cms: { de: { settings: { gtmId: 'GTM-TEST1', gtmMarketing: !!opts.marketing, privacyPageId: 'privacy' } } },
  }
  const r = (tpl: string) => env.renderString(tpl, ctx)

  await build({
    entryPoints: [path.join(SRC, 'scripts/inline/consent.ts')],
    bundle: true, format: 'iife', minify: true, outfile: path.join(dir, 'inline-consent.js'), logLevel: 'silent',
  })
  await build({
    entryPoints: [path.join(SRC, 'scripts/index.ts')],
    bundle: true, format: 'esm', splitting: true, outdir: path.join(dir, 'js'), logLevel: 'silent',
  })
  const css = ['reset.css', 'base.css', 'consent.css', 'click-to-load.css']
    .map((f) => readFileSync(path.join(SRC, 'assets/css', f), 'utf8')).join('\n')
  const filler = Array.from({ length: 12 }, (_, i) => `<p>Absatz ${i + 1}. ${'Text '.repeat(60)}</p>`).join('\n')

  writeFileSync(path.join(dir, 'index.html'), `<!doctype html>
<html lang="de" data-gtm-id="GTM-TEST1"${opts.marketing ? ' data-gtm-marketing' : ''}>
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Browser test</title><link rel="icon" href="data:,">
  <style>${css}
  /* minimal look, as a customer would add: the banner must stay usable with a real height */
  .consent-banner { padding: 1rem; border-top: 1px solid; }
  :focus-visible { outline: 2px solid; outline-offset: 2px; }
  </style>
  <script>${readFileSync(path.join(dir, 'inline-consent.js'), 'utf8')}</script>
</head>
<body>
  <a href="#main" class="skip-link">Zum Hauptinhalt springen</a>
  ${r('{% include "core/components/consent-banner.njk" %}')}
  <header class="site-header"><a href="/">Logo</a></header>
  <main id="main" tabindex="-1">
    <h1>Testseite</h1>
    <p><a href="tel:+43123456" id="tel">Anrufen</a> <a href="/x" id="plain">Normaler Link</a></p>
    ${r('{% from "macros/click-to-load.njk" import clickToLoad with context %}{{ clickToLoad({ src: "/embed.html", title: "Anfahrt", provider: "OpenStreetMap", ratio: "4 / 3" }) }}')}
    ${filler}
  </main>
  <footer class="site-footer"><a href="/de/privacy/">Datenschutz</a> ${r('{% include "core/partials/consent-open.njk" %}')}</footer>
  <script type="module" src="/js/index.js"></script>
</body>
</html>`)
  writeFileSync(path.join(dir, 'embed.html'), '<!doctype html><title>Embed</title><p>Eingebettet</p>')
  return dir
}

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }

export function serve(dir: string): Promise<{ server: Server; base: string }> {
  const server = createServer((req, res) => {
    let file = path.join(dir, decodeURIComponent((req.url ?? '/').split('?')[0]))
    if (file.endsWith('/')) file = path.join(file, 'index.html')
    if (!file.startsWith(dir) || !existsSync(file)) { res.writeHead(404).end(); return }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' })
    res.end(readFileSync(file))
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
    const { port } = server.address() as { port: number }
    resolve({ server, base: `http://127.0.0.1:${port}` })
  }))
}

export function launch(executablePath: string): Promise<Browser> {
  return puppeteer.launch({ executablePath, headless: true, args: ['--no-first-run', '--no-default-browser-check'] })
}

export interface TestPage {
  page: Page
  /** Requests to other hosts (answered empty, never sent). */
  external: string[]
  /** Same-origin requests (path only), e.g. to see whether the embed was fetched. */
  local: string[]
  errors: string[]
  close: () => Promise<void>
}

/** A page in a fresh browser context (empty storage and cookies). */
export async function openPage(browser: Browser, base: string, width = 1280, height = 800): Promise<TestPage> {
  const ctx = await browser.createBrowserContext()
  const page = await ctx.newPage()
  await page.setViewport({ width, height })
  // reset.css scrolls smoothly; with reduced motion it jumps, so focus-scrolling is immediate and
  // the tests need no timing guesses.
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  const external: string[] = []
  const local: string[] = []
  const errors: string[] = []
  await page.setRequestInterception(true)
  page.on('request', (req) => {
    const url = req.url()
    if (url.startsWith(base)) { local.push(new URL(url).pathname); return void req.continue() }
    if (url.startsWith('data:')) return void req.continue()
    external.push(url)
    void req.respond({ status: 200, contentType: 'text/javascript', body: '' })
  })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(base + '/', { waitUntil: 'networkidle0' })
  return { page, external, local, errors, close: () => ctx.close() }
}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Short description of the focused element, for assertion messages. */
export const focused = (page: Page) => page.evaluate(() => {
  const a = document.activeElement
  if (!a || a === document.body) return 'body'
  return `${a.tagName.toLowerCase()}${a.id ? '#' + a.id : ''}${a.className ? '.' + String(a.className).split(' ')[0] : ''}`
})

export const bannerVisible = (page: Page) =>
  page.$eval('#consent-banner', (b) => getComputedStyle(b).display !== 'none')

/** window.dataLayer with gtag's `arguments` objects turned into arrays. */
export const dataLayer = (page: Page): Promise<any[]> => page.evaluate(() =>
  JSON.parse(JSON.stringify(((window as any).dataLayer ?? []).map((e: any) =>
    e && typeof e === 'object' && typeof e.length === 'number' ? Array.from(e) : e))))

export function cleanup(dir: string) { rmSync(dir, { recursive: true, force: true }) }
