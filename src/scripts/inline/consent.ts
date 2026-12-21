// Runs synchronously in <head>, before paint. Included only when settings.gtmId is set (and not in
// preview). Reads the container settings from <html data-gtm-*> — never templated into this
// file, or its CSP hash (config/headers.ts) would no longer match.
//
// Consent Mode v2 "basic": without a stored choice nothing loads from Google; <html> gets
// data-consent-state="pending" so base.css shows the banner. With a stored choice that allows
// statistics or marketing, GTM loads right away. Contract: ui-contracts.md → "Consent banner".
import { readConsent, consentModeState, type ConsentChoice, type ItsshopsWindow } from '../consent-store.js'

;(function () {
  const root = document.documentElement
  const id = root.getAttribute('data-gtm-id')
  if (!id) return
  const w = window as ItsshopsWindow
  const marketingOffered = root.hasAttribute('data-gtm-marketing')
  const auth = root.getAttribute('data-gtm-auth')
  const preview = root.getAttribute('data-gtm-preview')

  let loaded = false
  function gtag(..._args: unknown[]) {
    // GTM expects the arguments object itself, not an array.
    // eslint-disable-next-line prefer-rest-params
    ;(w.dataLayer = w.dataLayer || []).push(arguments)
  }
  function load(choice: ConsentChoice) {
    const c = { statistics: choice.statistics, marketing: marketingOffered && choice.marketing }
    if (loaded || !(c.statistics || c.marketing)) return
    loaded = true
    gtag('consent', 'default', consentModeState({ statistics: false, marketing: false }))
    gtag('consent', 'update', consentModeState(c))
    w.dataLayer!.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
    const s = document.createElement('script')
    s.async = true
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(id!) +
      (auth && preview ? '&gtm_auth=' + encodeURIComponent(auth) + '&gtm_preview=' + encodeURIComponent(preview) + '&gtm_cookies_win=x' : '')
    document.head.appendChild(s)
  }

  const api = (w.itsshops = w.itsshops || {})
  api.gtm = { load, isLoaded: () => loaded, gtag }
  api.consent = { get: readConsent }
  // For customer scripts (e.g. a form's success event): a no-op until GTM is loaded.
  api.track = function (event: string, params?: Record<string, unknown>) {
    if (loaded) w.dataLayer!.push(Object.assign({ event }, params))
  }

  const stored = readConsent()
  if (stored) load(stored)
  else root.setAttribute('data-consent-state', 'pending')
})()
