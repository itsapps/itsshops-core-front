# Mail providers over `fetch`, no SDKs

**Status:** Active
**Date:** 2026-12-21

## Context

Core sends one kind of request per mail provider: one mail. Resend and Mailgun came with their SDKs
(`resend`, `mailgun.js` + `form-data`). tsup builds with `splitting: false`, so the
`await import('./resend' | './mailgun')` in the facade was inlined: every built mail function
imported **both** SDKs at top level, and every cold start loaded them whatever `EMAIL_PROVIDER`
said. A third provider, Brevo, was needed; its official SDK is generated for the whole API
(~7 MB unpacked) and changes its API between majors.

## Decision

Every provider calls its REST endpoint with the platform `fetch` (Node ≥ 18 also has `FormData`
and `Blob`), through one `postMail()` helper in `services/email.ts` that sets the User-Agent and
turns network failures and non-2xx responses into `<Provider> error …` throws. No SDK, no
dependency. The default provider became `resend` (was `mailgun`, which no shop used); values and
default live in `src/shared/email-provider.ts`, shared by the functions and the privacy policy.

## Consequences

- Smaller functions, no SDK upgrades to follow; a provider's API change is ours to track (each
  wrapper is ~30 lines, wire format pinned by unit tests).
- The retry is ours too: a short one in `postMail()`, only where the provider can't have the mail or
  says to come back (429, 502, 503, no connection).
- `SendMailParams` / `sendMail` stayed the same for callers and customers.
- Provider quirks are handled in the wrapper, e.g. Brevo's address objects and HTML wrapping of a
  text-only mail (`commerce-and-netlify.md` → "Services").
- All three were checked with real sends before release; repeat one when a wrapper changes.
