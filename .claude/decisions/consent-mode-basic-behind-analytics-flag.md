# Consent banner: Consent Mode v2 basic, behind the `analytics` flag

**Status:** Active
**Date:** 2026-12-21

## Context

Core had a `settings.gtmId` field for a long time that did nothing. A shop needed GA4 through
GTM with nothing loading before consent, a banner that passes WCAG 2.2 AA, and its own tracking
events. A banner and GTM site-wide touch every page's CSP, the privacy policy and Lighthouse, and
core is shared by shops that don't track at all.

## Decision

- **Consent Mode v2 "basic":** `gtm.js` loads only after consent; before it nothing from Google
  (no "advanced" cookieless pings). Order: `consent default` (all denied) → `update` → `gtm.js`.
  The inline head script (`scripts/inline/consent.ts`) is static and reads per-site values from
  `<html data-gtm-*>`, so its CSP hash is the same on every site.
- **Behind a feature flag `analytics`** in both stacks, default off. core-back shows the
  settings group only with it; core-front's resolver drops the GTM values without it. Rejected:
  turning on whenever `gtmId` is set — a value typed into a dataset alone would put a banner
  and Google tags on a live site. Name: the purpose, open for other providers later; `consent`
  would do nothing without GTM, `tracking` collides with `config.tracking`.
- **Choice in `localStorage`** (versioned, 12 months), not a cookie: nothing a server needs.
- **Non-modal bottom banner**, no focus trap; the page stays usable. While visible the page gets
  `scroll-padding` and room below `<body>` in banner height, so a focused element is never under
  it (2.4.11) — scroll-padding alone failed for the footer's last links (found in a
  browser check; `npm run test:browser` covers it now).
- **CSS in own files** (`consent.css`, `click-to-load.css`), imported by the customer like
  `age-gate.css`: a CSS file can't read the flag, and `base.css` must not grow for shops without
  the feature.
- **Click-to-load per click**, nothing remembered: the placeholder names the provider; the
  click is the consent for that one embed.

## Consequences

- Turning it on needs: `features.analytics` in both stacks, `consent.css`, a `gtmId`, and a
  footer override that includes `core/partials/consent-open.njk` (the reopen button).
- Before a release touching the banner or click-to-load, run `npm run test:browser`.
- Tag-specific behaviour (which events, GA4 config) lives in the shop's GTM container, not core;
  core only pushes `track()` events and the configured click rules.
