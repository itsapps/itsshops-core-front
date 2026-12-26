/**
 * Consent banner (`core/components/consent-banner.njk`): first visit, reopening via any
 * `[data-consent-open]` button, saving the choice and loading / unloading GTM through the inline
 * script's `window.itsshops.gtm`. Contract: `ui-contracts.md` → "Consent banner".
 *
 * Visibility is `<html data-consent-state>`: `pending` (no valid choice — set by the inline
 * script before paint) or `open` (reopened); consent.css shows the banner for both. Non-modal: no
 * focus trap; while visible, `--consent-banner-height` on <html> drives `scroll-padding-bottom`
 * and room below the page (consent.css), so a focused element stays above the banner, also the
 * last ones in the footer (WCAG 2.2 2.4.11).
 */
import { readConsent, writeConsent, consentModeState, type ConsentChoice, type ItsshopsWindow } from './consent-store.js'

/** Google's analytics/ads cookies and localStorage keys (`_gcl_ls`) on the site's own domain; deleted when a category is withdrawn. */
const GOOGLE_PREFIXES = ['_ga', '_gid', '_gcl']

export function initConsent(): void {
  const found = document.querySelector<HTMLElement>('[data-consent]')
  if (!found) return
  const banner: HTMLElement = found
  const root = document.documentElement
  const w = window as ItsshopsWindow
  const gtm = w.itsshops?.gtm
  const marketingOffered = banner.hasAttribute('data-consent-marketing')

  const mainLayer = banner.querySelector<HTMLElement>('[data-consent-layer="main"]')
  const settingsLayer = banner.querySelector<HTMLElement>('[data-consent-layer="settings"]')
  const settingsToggle = banner.querySelector<HTMLButtonElement>('[data-consent-settings]')
  const status = document.querySelector<HTMLElement>('[data-consent-status]')
  const box = (category: 'statistics' | 'marketing') =>
    banner.querySelector<HTMLInputElement>(`input[data-consent-category="${category}"]`)

  let opener: HTMLElement | null = null

  const visible = () => root.hasAttribute('data-consent-state')
  const syncPadding = () => {
    // consent.css turns this into scroll-padding + room below the page; scroll-padding alone
    // can't lift the footer's last links: the page is already scrolled to its end.
    if (visible()) root.style.setProperty('--consent-banner-height', `${banner.offsetHeight}px`)
    else root.style.removeProperty('--consent-banner-height')
  }

  function showLayer(layer: 'main' | 'settings') {
    if (mainLayer) mainLayer.hidden = layer !== 'main'
    if (settingsLayer) settingsLayer.hidden = layer !== 'settings'
    settingsToggle?.setAttribute('aria-expanded', String(layer === 'settings'))
    const heading = banner.querySelector<HTMLElement>(`[data-consent-layer="${layer}"] [data-consent-heading]`)
    if (heading?.id) banner.setAttribute('aria-labelledby', heading.id)
    if (layer === 'settings') {
      const current = readConsent()
      const stats = box('statistics')
      const mkt = box('marketing')
      if (stats) stats.checked = current?.statistics ?? false
      if (mkt) mkt.checked = current?.marketing ?? false
    }
    syncPadding()
  }

  function open(layer: 'main' | 'settings', from: HTMLElement | null) {
    opener = from
    root.setAttribute('data-consent-state', 'open')
    showLayer(layer)
    banner.querySelector<HTMLElement>(`[data-consent-layer="${layer}"] [data-consent-heading]`)?.focus()
  }

  function close() {
    root.removeAttribute('data-consent-state')
    syncPadding()
    // Focus was on a banner button that is gone now: back to the opener, else to <main>.
    const target = opener && document.contains(opener) ? opener : document.getElementById('main')
    target?.focus()
    opener = null
  }

  function decide(choice: ConsentChoice) {
    const next = { statistics: choice.statistics, marketing: marketingOffered && choice.marketing }
    const prev = readConsent()
    writeConsent(next)
    w.dispatchEvent(new CustomEvent('itsshops:consent', { detail: next }))
    if (status) status.textContent = status.dataset.savedText ?? ''

    if (gtm?.isLoaded()) {
      gtm.gtag('consent', 'update', consentModeState(next))
      const withdrawn = (prev?.statistics && !next.statistics) || (prev?.marketing && !next.marketing)
      if (withdrawn) {
        deleteGoogleCookies()
        deleteGoogleStorage()
        // GTM and its tags stay in memory until the page is left.
        location.reload()
        return
      }
    } else {
      gtm?.load(next)
      if (gtm?.isLoaded()) void import('./tracking.js').then((m) => m.initTracking())
    }
    close()
  }

  banner.querySelectorAll<HTMLButtonElement>('[data-consent-accept]').forEach((b) =>
    b.addEventListener('click', () => decide({ statistics: true, marketing: true })))
  banner.querySelectorAll<HTMLButtonElement>('[data-consent-reject]').forEach((b) =>
    b.addEventListener('click', () => decide({ statistics: false, marketing: false })))
  banner.querySelector<HTMLButtonElement>('[data-consent-save]')?.addEventListener('click', () =>
    decide({ statistics: !!box('statistics')?.checked, marketing: !!box('marketing')?.checked }))
  settingsToggle?.addEventListener('click', () => {
    showLayer('settings')
    banner.querySelector<HTMLElement>('[data-consent-layer="settings"] [data-consent-heading]')?.focus()
  })

  document.addEventListener('click', (e) => {
    const trigger = (e.target as Element | null)?.closest<HTMLElement>('[data-consent-open]')
    if (trigger) open('settings', trigger)
  })

  // Escape closes a reopened banner (a choice exists); the first-visit banner needs a choice.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && root.getAttribute('data-consent-state') === 'open' && readConsent()) close()
  })

  window.addEventListener('resize', syncPadding)
  if (visible()) showLayer('main')
  if (gtm?.isLoaded()) void import('./tracking.js').then((m) => m.initTracking())
}

/** Deletes `_ga*`, `_gid`, `_gcl*` on this host and every parent domain (GA sets `.example.at`). */
export function deleteGoogleCookies(): void {
  const names = document.cookie.split(';').map((c) => c.split('=')[0].trim())
    .filter((n) => GOOGLE_PREFIXES.some((p) => n.startsWith(p)))
  const parts = location.hostname.split('.')
  const domains = [''].concat(parts.slice(0, -1).map((_, i) => '; domain=.' + parts.slice(i).join('.')))
  for (const name of names) {
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain}`
    }
  }
}

/** Deletes Google's localStorage entries, e.g. `_gcl_ls` (ad click data of the conversion linker). */
export function deleteGoogleStorage(): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (GOOGLE_PREFIXES.some((p) => key.startsWith(p))) localStorage.removeItem(key)
    }
  } catch { /* storage unavailable: nothing stored */ }
}
