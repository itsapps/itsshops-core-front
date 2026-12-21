/**
 * Click tracking into GTM's `dataLayer`, started by `consent.ts` once GTM has loaded (i.e. after
 * consent). Rules come from `config.tracking` as JSON in `#itsshops-tracking`
 * (`core/components/consent-banner.njk`). Other scripts push events with
 * `window.itsshops.track()` (defined by the inline script). Contract: `ui-contracts.md` → "Consent banner".
 */
import type { ItsshopsWindow } from './consent-store.js'

type Rule = { selector: string; event: string; params?: Record<string, unknown> }
type TrackingData = { rules: Rule[]; locations: { header: string; footer: string; content: string } }

const LINK_TEXT_MAX = 80
let started = false

/** Pushes an event — only once GTM is loaded, never queued before consent. */
export function track(event: string, params: Record<string, unknown> = {}): void {
  const w = window as ItsshopsWindow
  if (!w.itsshops?.gtm?.isLoaded()) return
  ;(w.dataLayer = w.dataLayer || []).push({ event, ...params })
}

function readData(): TrackingData {
  const el = document.getElementById('itsshops-tracking')
  try {
    if (el?.textContent) return JSON.parse(el.textContent) as TrackingData
  } catch { /* fall through */ }
  return { rules: [], locations: { header: 'header', footer: 'footer', content: 'content' } }
}

export function linkParams(el: Element, locations: TrackingData['locations']): Record<string, unknown> {
  const href = el.getAttribute('href')
  const text = (el.textContent ?? el.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim()
  const location = el.closest('footer, [role="contentinfo"]') ? locations.footer
    : el.closest('header, [role="banner"]') ? locations.header
    : locations.content
  return {
    ...(href ? { link_url: (el as HTMLAnchorElement).href || href } : {}),
    link_text: text.slice(0, LINK_TEXT_MAX),
    link_location: location,
  }
}

export function initTracking(): void {
  if (started) return
  started = true
  const data = readData()

  document.addEventListener('click', (e) => {
    const target = e.target as Element | null
    if (!target?.closest) return
    const own = target.closest<HTMLElement>('[data-track]')
    if (own?.dataset.track) {
      track(own.dataset.track, linkParams(own, data.locations))
      return
    }
    for (const rule of data.rules) {
      let el: Element | null = null
      try { el = target.closest(rule.selector) } catch { continue } // invalid selector in config
      if (el) {
        track(rule.event, { ...linkParams(el, data.locations), ...rule.params })
        return
      }
    }
  }, { capture: true })
}
