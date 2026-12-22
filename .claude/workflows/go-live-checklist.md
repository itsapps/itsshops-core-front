# Go-live checklist (every shop)

What every shop must have in place before it goes live — and re-check when the item's source
changes. Generic only: each customer `CLAUDE.md` records its **own** state (what's done / open) and
links here. Mechanisms behind the items: `architecture/commerce-and-netlify.md` ("Withdrawal",
"Order confirmation content", "Legal texts"), `architecture/i18n.md` ("Form of address").
Not legal advice — the owner confirms the legal choices (WKO templates / lawyer).

## Production setup (usual order)

- [ ] **Production dataset** — export the dataset the shop was built on and import it into
      `production` (core-back `.claude/workflows/datasets.md`), then **delete the test data**
      (test orders, test sign-ups of form functions and the newsletter, test users) and check the
      dataset is **private**. Editors stop working in the old dataset from then on.
- [ ] **Secrets after the import:** the export carries `secrets.itsshops` with the **staging**
      values — set the production ones in the production Studio's Integrations dialog
      (`functionsSecret` = the production frontend's `SERVER_FUNCTIONS_SECRET`, `netlifyBuildHook`
      = the production build hook; core-back `architecture/plugin-and-config.md` → Secrets).
- [ ] **The production pair of Netlify projects** (frontend + Studio, next to the staging pair,
      which stays): `consuming-core-and-deploy.md` → "Netlify projects per customer"; env below.

## Netlify (site settings)

- [ ] **Paid plan (Personal or Pro) with auto recharge** — running out of credits pauses the site.
      The per-IP `rateLimit` wrappers (withdrawal's only abuse guard besides the honeypot) work on
      every plan, but Free/Personal allow only 2 rules per site. See `netlify-plans.md`.
- [ ] **`SHOP_FORMALITY`** set for **all scopes** (`formal` default "Sie", `informal` "Du") — before
      the first deploy of a core with the switch; build-only gives a "Du" site with "Sie" mails.
- [ ] `SHOP_TIMEZONE` only if not `Europe/Vienna` — then for **all scopes** (builds and functions
      must agree on the day a discount period starts/ends).
- [ ] Functions region: a setting per site in the Netlify UI, active from the next deploy. For a site
      whose functions process personal data, check that it is an EU region (e.g. Frankfurt).
- [ ] Env values changed with `netlify env:set`: it resets the variable's scopes to all → check
      them afterwards (secrets: Functions only).
- [ ] `SANITY_STUDIO_URL` = the deployed Studio, scope incl. **Functions** (the shop's new-order mail
      links the order in the Studio; unset → no button).
- [ ] Function wrappers wired: `order-withdraw` (+ `rateLimit`), `order-withdraw-notify`,
      `order-status`, `payment-webhooks`, `preview` + `preview_enable`; no `notifyEmail` /
      `captcha` options passed.
- [ ] With checkout: `NETLIFY_BUILD_HOOK` (Functions scope, the production site's build hook) +
      `netlify/functions/discount_rebuild.mts` (`schedule: '5 23 * * *'`) — product pages follow
      discount periods only through it (scheduled functions run on a project's published production
      deploy — a separate staging project runs it too, with or without its own hook).
- [ ] Production frontend: its **own** `SERVER_FUNCTIONS_SECRET` and `PREVIEW_SESSION_SECRET`
      (Functions scope, not the staging values), `SERVER_FUNCTIONS_ALLOWED_ORIGINS` = the
      production Studio origin, a **build hook** for `production`.
- [ ] Production Studio project: `SANITY_STUDIO_NETLIFY_SITE_ID` = the production **frontend**
      project (check: the Deploy dialog's badge shows, not a broken image); no credential in any
      `SANITY_STUDIO_*` var — Netlify env **and** the backend's local `.env` / `.env.production`
      (`sanity build` reads it; core-back `CLAUDE.md` rule).
      `SANITY_STUDIO_NETLIFY_FUNCTIONS_ENDPOINT` = the site's **primary domain** (the one Netlify
      redirects the others to, e.g. `https://www.…`): Presentation opens its preview there and
      connects only to that origin — after a redirect it shows "preview URL origin does not match"
      and visual editing stays off (seen 2026-11-15). Check with `curl -sI <endpoint>` (no 301).
- [ ] Studio environment banner (core-back, `studio-components.md`): production Studio
      `SANITY_STUDIO_ENV=production` or unset (no banner) and `SANITY_STUDIO_WORKSPACE_NAME` without
      an "(Staging)" suffix; the staging Studio keeps `SANITY_STUDIO_ENV=staging`.
- [ ] **Stripe webhook endpoint** in **test and live mode** (Developers → Webhooks):
      `https://<site>/api/payment/webhooks` (the wrapper's `path`), events
      `payment_intent.succeeded`, `charge.refunded`, `refund.updated`; its signing secret →
      `STRIPE_ENDPOINT_SECRET` (test secret on staging, live on production).

## Studio — settings

- [ ] **Integrations** (toolbar plug icon, as administrator) in the **production** Studio: the
      production `SERVER_FUNCTIONS_SECRET`, the production build hook, the Vinofact token
      (vinofact shops). Check: Deploy → "Build requested"; a test mail from an order.
- [ ] **Sanity CORS origins** (Manage → project → API) include the live frontend domain(s)
      (`https://<domain>`, `https://www.<domain>`), **without** credentials. `cdn.sanity.io`
      checks them whenever the browser sends an `Origin` header with an image request and
      answers `403 "CORS Origin not allowed"` otherwise — seen in Presentation inside Sanity's
      Dashboard (Firefox sends `Origin` there): the preview showed no images. Harmless for a
      private dataset (no credentials → anonymous reads return nothing).
- [ ] **Register the production Studio with Sanity** (`sanity deploy --external` once, app id
      as `SANITY_STUDIO_APP_ID` in the Studio's Netlify env + `.env.production`, deploy token as
      `SANITY_AUTH_TOKEN` so every build re-registers): without it the Dashboard's Content Agent and Media Library don't work.
      Without the token: repeat by hand after every production Studio release. Steps: `consuming-core-and-deploy.md` →
      "Registering the production Studio with Sanity".

- [ ] **Settings → Company:** name, address, email, phone, **VAT ID** (no placeholder), owner;
      register number + court only if registered. Shown in every mail footer and in the generated
      withdrawal instructions (missing name/address/email → the mail falls back to a short notice).
- [ ] **Settings → Notifications:** sender name/email; `shopNotificationEmail` if the shop inbox
      differs from the sender.
- [ ] **Shop settings → Returns:** return costs (`returnShippingBorneBy` — owner decision), return
      address if different from the company address, **start of the withdrawal period**,
      **exceptions** (§ 18), optional return note.
- [ ] **With `analytics`:** publish the GTM container (a manual step in the GTM UI); in the
      `production` dataset set `gtmId` (+ `gtmMarketing` if it has ad tags) and leave `gtmAuth` /
      `gtmPreview` **empty** — a dataset copied from staging carries the staging environment along.
      Compare the GA4 staging property with the live one (key events, custom dimensions,
      cross-domain: not part of the container). With `gtmMarketing`: one `extraSections` entry per ad
      provider in the privacy policy (core's "advertising" section refers to them; provider + address,
      data, cookies + lifetimes, transfer), and no pixel reads form data. Container rules: `ui-contracts.md` → "The GTM container".
- [ ] Shipping methods: delivery time (optional) and realistic rates — the "Versand & Zahlung" page
      shows them as they are.

## Studio — pages & menus

- [ ] **Withdrawal policy page** (`shopSettings.withdrawalPolicyPage`) contains the
      `withdrawalPolicyModule`; any old hand-typed policy text removed (page and order mail must not
      say different things).
- [ ] **"Versand & Zahlung" page** with the `shippingInfoModule`, its "Zahlungsarten" field
      (`paymentInfo`, every locale) listing the **payment methods enabled in Stripe live mode**;
      selected as `shopSettings.shippingInfoPage`
      (the checkout links it at the top and above the order button); linked in the footer menu.
- [ ] **Privacy page** (`settings.privacyPage`) contains the `privacyPolicyModule` (old hand-typed
      text removed); an **extra section** for every external service the shop adds itself — each
      host in `headers.extra` (e.g. map tiles) needs one; DPO contact only if one is appointed.
      Env `EMAIL_PROVIDER` (`resend` default, `brevo`, `mailgun`) / `MAILGUN_USE_EU_REGION_URL` /
      `WC_CONSUMER_KEY` visible to the **build** (the policy reads them); the provider's key
      (`RESEND_API_KEY` / `BREVO_API_KEY` / `MAILGUN_*`) in the Functions scope only. Owner: data processing agreements (AVV) with the processors
      named there that aren't covered by the provider's own terms (e.g. wineNET).
- [ ] `netlify/functions/order_meta_cleanup.mts` wrapper (`schedule: '@daily'`) — the privacy
      policy states that unpaid checkout data is deleted after 30 days.
- [ ] Footer: the withdrawal function link ("Vertrag widerrufen") is present (core appends it if
      missing) and the policy pages are linked.
- [ ] **SEO texts** (every locale): each page has a meta description (an empty one falls back to
      `settings.siteShortDescription` — the same text on every page, and in the default language on
      other locales unless that field is translated); meta titles only where they should differ
      from the page title; `settings.siteTitle` is the brand name (it suffixes every title).
      Fallback chain: `architecture/templates-and-assets.md` → "SEO head".
- [ ] Customer page `modules` array (backend `schema/extensions.ts`) includes
      `withdrawalPolicyModule`, `shippingInfoModule` and `privacyPolicyModule`; the site's CSS lays
      them out like its text modules.

## Owner approval

- [ ] The owner has read and approved the generated withdrawal instructions + model form (for a
      "Du" shop explicitly the **"Du" version** — it differs from the literal model text in forms
      of address only).
- [ ] Return costs, return address, period start and exceptions confirmed by the owner.

## Tests on the live configuration

- [ ] Every enabled country has a shipping method and a tax rule for each tax category in use
      (Shop settings → countries / tax): a test order to a second country if more than one is
      enabled.
- [ ] Test orders (card, Apple/Google Pay, EPS; pickup if offered): confirmation shows order date,
      payment method, shipping method, full withdrawal instructions, warranty notice, company footer;
      the shop inbox gets the separate new-order mail (German, Studio button, Reply-To customer).
- [ ] Test withdrawal (matched + one with a made-up order number): receipt with date/time, shop
      notification to the shop inbox; delete the test records in the Studio afterwards.
- [ ] `npm run check:functions` passed for the core version being deployed.
- [ ] **Rich Results Test** (<https://search.google.com/test/rich-results>) on a product page with
      sibling variants and one without: product/merchant listing valid, shipping details and return
      policy recognised. Needs `company.name`, shipping methods with a delivery time in days ("2 – 5
      Werktage") and the return settings (`templates-and-assets.md` → "schema.org").
- [ ] **Keyboard pass** on the same page types: Tab from the address bar reaches the skip link
      first, every control shows a visible focus ring (fields, filled and outlined buttons,
      overlays). **Safari** Tabs only to buttons and fields by default — turn on Settings →
      Advanced → "Press Tab to highlight each item on a webpage" (or use Option-Tab) before
      calling the skip link or links unreachable. VoiceOver starts on the skip link by itself.
- [ ] **Screen reader pass** (VoiceOver, Safari **and Firefox** — Firefox exposes form states Chrome
      doesn't, `ui-contracts.md` → "Form fields"): checkout for delivery and pickup, submitted empty,
      Enter in a wrong field, a wrong coupon code, an empty cart. Test with macOS and the VoiceOver
      voice in the site's language: with an English system, VoiceOver spoke only "navigation" for
      `<nav aria-label="…">` on German pages (the caption panel showed the name; the English pages
      were fine, 2026-12) — not a markup bug.
- [ ] **Lighthouse accessibility on every page type**, not only the home page: home, shop/category,
      a product page, checkout, a text page (e.g. AGB). The home page can score 100 while shop
      controls and inline links fail contrast (seen 2026-10-19: muted text tokens and the brand
      colour as link colour). PageSpeed Insights' anonymous quota runs out quickly — run it locally:
      `npx lighthouse@12.8.2 <url> --only-categories=accessibility --chrome-flags="--headless=new"`.

## Data safety

- [ ] Weekly **production dataset backup** running (own private `sanity-backups` repo) and one
      restore test done (decrypt + unpack): `workflows/sanity-dataset-backups.md`.

## Relaunch & search engines (right after go-live)

- [ ] **Relaunch: old URLs redirected** via `config.redirects` (`configuration.md` → "Redirects";
      `netlify.toml` rules don't work — core's 404 catch-alls match first). Old URL sources: the old
      `sitemap.xml`; Search Console → Performance → Pages (16 months, data predates verification)
      and Indexing → "Not found (404)" (keeps filling as Google re-crawls); Wayback
      `web.archive.org/cdx/search/cdx?url=<domain>/*&collapse=urlkey`; the old host/agency.
- [ ] **Google Search Console** domain property (DNS TXT on the root — host field empty or `@`,
      next to the existing SPF record, never replacing it; keep it after verifying), submit
      `sitemap.xml`. **Bing Webmaster Tools**: "Import from GSC" (also feeds DuckDuckGo, Yahoo,
      Ecosia, Copilot/ChatGPT search).

## Ongoing (after go-live)

- [ ] Payment-methods text re-checked **whenever payment methods change in the Stripe Dashboard**.
- [ ] Unmatched withdrawals: assign to an order or delete **within 30 days** (editor rule).
- [ ] New statutory wording (FAGG Anhang I/II, Directive Annex I) → update core's translations
      verbatim, never per shop.
