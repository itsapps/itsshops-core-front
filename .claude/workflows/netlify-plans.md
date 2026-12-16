# Netlify plans — which plan a shop needs

Netlify's credit-based plans (checked 2026-10-16; prices change — re-check
<https://www.netlify.com/pricing/> before advising a customer). Each customer site runs on the
customer's own Netlify account (see `consuming-core-and-deploy.md` → "Deploy identity"), so the customer pays.

## Plans

| Plan | Price / month | Credits / month | Extra credits (auto recharge) |
|---|---|---|---|
| Free | $0 | 300 | none — hard limit |
| Personal | $9 | 1,000 | 500 for $5 |
| Pro | $20 (unlimited members) | 3,000 | 1,500 for $10 |

Bought or recharged credits roll over to later months.

**Credits run out → every site on the account is paused** ("Site not available"). For a live shop
that means lost orders and a dead `wc_api`, so on Personal/Pro **enable auto recharge** (Team Owner
only, applies to all projects of the team). Never run a live shop on Free.

## What costs credits

([How credits work](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/))

| Usage | Credits |
|---|---|
| Production deploy (successful) | 15 — failed deploys, rollbacks, deploy previews and branch deploys (`staging`) are free |
| Bandwidth | 20 per GB |
| Compute (functions, incl. the Studio `preview` function) | 10 per GB-hour |
| Web requests | 2 per 10,000 (edge functions count as requests, not compute) |
| Form submissions | free |

Shop specifics that keep usage low:
- Product/content images come from the Sanity CDN, not Netlify — Netlify bandwidth is only
  HTML/CSS/JS.
- Production deploys happen only on a push to `production` or the Studio deploy dialog
  (core-back `DeployDialog` → Netlify build API); there is no per-publish build hook. **Deploys are
  usually the biggest item** — ~65 deploys alone use up Personal's 1,000 credits.
- Functions are short (checkout, Stripe webhooks, `wc_api` polling by the ERP, daily
  `order_meta_cleanup`).

Rough small-shop month: 20 deploys (300) + a few GB (50–150) + requests/compute (50–100) ≈
400–550 credits → **Personal is enough**; move to Pro if usage regularly exceeds ~800 or the shop
needs more than 2 rate-limit rules.

## Rate limits (`config.rateLimit` in function wrappers)

([Rate limiting](https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/))
"All plans support rate limiting rules in code for serverless functions, edge functions, and
redirects." — but the number of code-based rules is capped **per project (site)**:

| Plan | Code-based rules per site |
|---|---|
| Free / Personal | 2 |
| Pro / Enterprise | 5 |
| Enterprise with High-Performance Edge | 100 (+ UI rules) |

The docs don't say explicitly how rules are counted; assume **one per function `rateLimit`
config**. A shop with the usual two rate-limited wrappers (`order_status`, `order_withdraw`) uses
exactly 2 — the Personal limit. A third rate-limited endpoint needs Pro.

## Other plan differences that matter here

- **Private repos owned by a GitHub organization** → Pro only. Repos under a personal GitHub user
  work on Personal.
- Observability: Personal 1 day; Pro 30-day analytics/metrics.
- Pro is the team plan (unlimited members); Personal is meant for one person — fine, since the
  customer account only deploys via the `user` remote PAT. On Pro, pushes by team members build
  as well (seen 2026-11-21), so the developer can be a member instead of using a PAT
  (`consuming-core-and-deploy.md` → "Deploy identity").
- **Role for the developer: Developer** — can create projects, trigger builds and edit project
  configuration; Owner-only are members/roles, team settings, deleting/transferring projects and
  extensions. "Team members are free on the Credit Pro plan" (Netlify docs, roles and permissions,
  read 2026-12-16).
- **Free injects a "Powered by Netlify" badge** (seen 2026-11-16): Netlify's edge adds
  `/.netlify/scripts/hud` (`data-account-tier="free"`), an `<iframe>` fixed bottom right
  (`#nl-badge-frame`; `#nl-hud-frame` when logged in to Netlify). On Free it can't be dismissed —
  the script says the badge is "part of the plan", so don't hide it. In a **Studio** it covers the
  publish/actions bar: move it with **Snippet injection** (Project configuration → Build & deploy
  → Post processing, before `</head>`):
  `<style>#nl-badge-frame,#nl-hud-frame{left:0!important;right:auto!important}</style>`, and
  remove the snippet once the team is on a paid plan. A frontend with core's CSP never loads it.

## Sanity plan (and other running costs)

(Owner's rule, 2026-10-22; re-check <https://www.sanity.io/pricing> before advising.)

- **Free** works while the dataset only holds content that is public anyway: a Free project's
  datasets are **public** (readable without a token). Fine for a pure content site.
- As soon as the dataset stores **personal data** — orders, customer names/addresses, i.e.
  **every shop** — the dataset must be **private**, which needs the paid plan (**15 $/month**).
- Netlify for a content site: Free while traffic and publishing stay low (each production
  deploy = 15 credits); Personal (9 $) beyond that. A live shop: Personal at least (see above),
  Pro (20 $) for a busy one.
- Transactional email (Resend): free tier ~2,000 mails/month (owner's figure) covers a small
  shop's order confirmations; check the daily limit too.
- Domain + email hosting stay with the customer's registrar (~30–40 €/year) — not part of our
  stack's cost.

Typical totals: content site 0 € (≈ 8 € busy), shop ≈ 22 € (15 $ + 9 $), busy shop ≈ 32 €.
