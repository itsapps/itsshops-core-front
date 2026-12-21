/**
 * Consent state, shared by the inline head script (`inline/consent.ts`, bundled into it) and the
 * banner script (`consent.ts`). Stored in localStorage — nothing server-side reads it, so a cookie
 * would only travel with every request. Contract: `ui-contracts.md` → "Consent banner".
 */

export const CONSENT_KEY = 'itsshops:consent'
/** Bump when the categories change: every stored choice is asked again. */
export const CONSENT_VERSION = 1
/** A choice is asked again after 12 months. */
export const CONSENT_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000

export type ConsentChoice = { statistics: boolean; marketing: boolean }
type StoredConsent = ConsentChoice & { v: number; at: number }

/** The stored, still valid choice — null when none, outdated, or storage is unavailable. */
export function readConsent(now = Date.now()): ConsentChoice | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<StoredConsent>
    if (v.v !== CONSENT_VERSION || typeof v.at !== 'number' || now - v.at > CONSENT_MAX_AGE_MS || v.at > now) return null
    return { statistics: v.statistics === true, marketing: v.marketing === true }
  } catch {
    return null
  }
}

export function writeConsent(choice: ConsentChoice, now = Date.now()): void {
  try {
    const stored: StoredConsent = { v: CONSENT_VERSION, at: now, statistics: choice.statistics, marketing: choice.marketing }
    localStorage.setItem(CONSENT_KEY, JSON.stringify(stored))
  } catch { /* storage unavailable: the banner shows again on the next page */ }
}

/** Google Consent Mode v2 fields for a choice. */
export function consentModeState(choice: ConsentChoice): Record<string, 'granted' | 'denied'> {
  const s = (on: boolean) => (on ? 'granted' : 'denied')
  return {
    analytics_storage: s(choice.statistics),
    ad_storage: s(choice.marketing),
    ad_user_data: s(choice.marketing),
    ad_personalization: s(choice.marketing),
  }
}

/** What the inline script puts on `window.itsshops` (customer scripts read consent here). */
export type ItsshopsGtm = {
  /** Loads GTM once (Consent Mode default denied → update → gtm.js). No-op without consent. */
  load: (choice: ConsentChoice) => void
  isLoaded: () => boolean
  /** `gtag()` — pushes its arguments to `dataLayer`. */
  gtag: (...args: unknown[]) => void
}

export type ItsshopsWindow = Window & {
  dataLayer?: unknown[]
  itsshops?: {
    gtm?: ItsshopsGtm
    consent?: { get: () => ConsentChoice | null }
    track?: (event: string, params?: Record<string, unknown>) => void
  }
}
