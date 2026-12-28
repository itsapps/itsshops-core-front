# Changelog

Versions are git tags (no `v` prefix); customers pin them in `package.json`
(`github:itsapps/itsshops-core-front#<tag>`). **Upgrading** lists what a customer must change.
Releasing: `.claude/workflows/consuming-core-and-deploy.md` → "Releasing a customer to production".

## Unreleased

- **Privacy policy names the light/dark choice:** with `manifest.colorScheme: 'light dark'` the
  browser-storage list has a new entry (`privacyPolicy.storage.items.theme`). Before, a site with the
  theme switch and nothing else stored said that it stores nothing in the browser.
- **Upgrading:** nothing has to change. A site that overrides `privacyPolicy.storage.none` and has the
  switch now shows `storage.intro`, the list and `storage.outro` instead.

- **Gallery controls:** new optional partial `overridable/gallery/controls.njk` (previous/next
  buttons, position dots, spoken position) for any `[data-gallery]`, e.g. a product card with several
  images. Until now a gallery without thumbnails could only be swiped. The product card has a new
  block `product_card_media` around its image link, to put a gallery there; `_galleryLazy` on
  `gallery/main.njk` keeps the first image of galleries further down a list lazy. No core CSS.
  `data-gallery-loop` on the `[data-gallery]` element: the first image follows the last one.
- **Upgrading:** nothing has to change; the HTML of cards and galleries stays the same.

- **Withdrawing consent also clears Google's localStorage** (`_ga*`, `_gid*`, `_gcl*`, e.g. `_gcl_ls`
  from the conversion linker). Before, only the cookies were deleted.
- **Upgrading:** nothing has to change. A shop with other marketing tags (Meta, …) deletes what they
  store itself, on the `itsshops:consent` event.

- **No i18next ad in the build log:** the "made possible by Locize" notice is switched off
  (`showSupportNotice: false`).
- **Upgrading:** nothing has to change.

- **Header in parts:** core's default header includes three new partials, so an own `header.njk`
  can reuse them instead of copying the menu markup: `overridable/partials/menu-toggle.njk`
  (burger), `main-menu-list.njk` (the `<ul>` with every link type and submenus; `_menuIdPrefix`
  for a second list on the page) and `locale-switcher.njk` (`_localeSwitcherAll` also lists the
  current locale). The default header's HTML is unchanged. `templates-and-assets.md` → "Own header".
- **Upgrading:** nothing has to change; an own `header.njk` keeps working. Recommended when it is
  touched next: use the partials. Several older copies skip `system` and `submenu` menu items.

- **`module._key` is always there:** core selects `_key` for every page and post module. Until now a
  module only had it if its own projection listed it, else ids built from it were `…-undefined`.
- **Empty modules leave nothing behind:** a module whose template renders nothing no longer gets an
  empty `div.module` (and its spacing). `.module:first-child` / `+ .module` see visible modules only.
- **"No template found for module type"** is logged only when the template is really missing, no longer
  for one that renders nothing (new filter `hasModuleTemplate`).
- **Upgrading:** nothing has to change. Ids a template builds from `module._key` with a fallback
  change from the fallback to the key; check only if CSS, scripts or links refer to them.

- **Lightbox buttons** (previous, next, close): dark, translucent ground and at least 44 × 44 px. The
  white signs were hard to see on bright photos.
- **Upgrading:** nothing has to change. A shop with its own lightbox look checks the buttons where
  they sit on the image (`background: none` on `.lightbox__nav, .lightbox__close` restores the old look).

- **Lightbox keyboard fix:** at the first and last image the previous/next button is `aria-disabled`
  instead of `disabled`. Before, it lost the focus there and the arrow keys stopped working until the
  next Tab. Slides that aren't shown are now really hidden from screen readers (`aria-hidden="true"`).
- **Upgrading:** only a shop that styles `.lightbox__nav:disabled` itself changes the selector to
  `.lightbox__nav[aria-disabled="true"]`.

- **Dated rebuild for any content:** new function `functions/dated-rebuild`,
  `createDatedRebuildHandler({ fetchPeriods, title })`. It starts the site's build hook on the day a
  period begins and the day after it ended, e.g. for offers or events that show and hide by date.
  `discount-rebuild` now runs on it, with the same behaviour and wrapper; only its log lines read
  differently ("Dated rebuild …" with `title: "Discount period"`).
- **Organisation type:** `schemaOrg: { organizationType: 'Winery' }` sets the schema.org type of the
  site's organisation wherever core names it (the node, `publisher`, `author`, `seller`). Default
  `Organization`, `@id` unchanged.
- **`jsonLdScript(node)`** is exported: builds a JSON-LD `<script>` for a customer's own nodes, without
  stega and with `<` escaped. Core's own JSON-LD goes through it, so CMS text containing `</script>`
  no longer breaks the page.
- **Upgrading:** nothing has to change. In core's JSON-LD a `<` now reads `\u003c`, the data is the same.

## 7.7.0

- **`sendMail`:** optional `provider` (this mail only; `EMAIL_PROVIDER` isn't read then) and
  `signal` (`AbortSignal`, cancels a hanging send). Without them nothing changes.
- **`functions/utils`** also exports `validationError` (400 with errors per field) and `safeEqual`
  (constant-time string compare).
- **Mails are retried briefly:** a send that fails with 429, 502, 503 or without a connection (DNS,
  refused) is tried up to 2 more times, after 0.5 s and 1 s. A hiccup at the provider no longer
  loses an order confirmation. Timeouts, dropped connections and other errors fail at once as
  before (the mail may already be accepted).
- **Forms: correct "invalid" state for screen readers** (checkout, withdrawal, login, register,
  recover, reset, newsletter). Firefox announced every empty required field as invalid on load:
  the fields now carry `aria-required="true"` instead of `required`. Real errors set `aria-invalid`
  (+ `.is-invalid`, until now only in the checkout) and are linked to their field by
  `aria-describedby`; login, register, recover and reset also focus the first field the server
  rejects. The checkout's billing fields are announced as required. `ui-contracts.md` → "Form fields".
- **Checkout with an empty cart** no longer stays `aria-busy="true"` (screen readers may skip the
  "cart is empty" message of a busy region).
- **Checkout coupon input is a `.form-field`:** it takes its look from `form.css` and the shop's
  `--field-*` tokens like every other field (until now core gave it none); its error is linked to it.
- **Upgrading:** nothing has to change. Recommended:
  - Delete an own field look on `.checkout-coupon__input` (border, padding, font, focus) — the
    `--field-*` tokens do it now.
  - A shop that overrides one of these forms: take over `aria-required` and the `id` /
    `aria-describedby` pairs. Own CSS or scripts that select by `[required]` / `:required` /
    `:invalid`: use `[aria-required="true"]` / `[aria-invalid="true"]`.

## 7.6.0

Pair with core-back 8.5.0 (settings `gtmMarketing`, `gtmAuth`, `gtmPreview`, page `noindex`).

- **Hidden pages:** pages and posts with core-back's new `noindex` switch get robots
  `noindex,nofollow`, no canonical/hreflang/JSON-LD (share tags stay — they're shared by link) and
  are left out of the sitemaps and `llms.txt` (a hidden home page also drops the Home and
  language links there). `ResolvedPage` / `ResolvedPost` gain `noindex: boolean`. Upgrading:
  nothing — the field defaults to off.
- **New feature flag `analytics`** (off by default; set it in core-back too): consent banner +
  Google Tag Manager after consent (Consent Mode v2 basic), with `settings.gtmId` set. Without the
  flag the GTM settings are ignored (until now `gtmId` did nothing at all): before a choice nothing loads from Google; statistics and marketing
  asked separately (marketing only with `settings.gtmMarketing`); choice kept 12 months; reopen via
  "Cookie-Einstellungen" in the footer; withdrawing deletes Google's cookies and reloads. GTM
  environment for staging via `gtmAuth` / `gtmPreview`. `ui-contracts.md` → "Consent banner".
- **Click tracking** (`config.tracking`): `tel:` / `mailto:` links by default, own rules by
  selector, `data-track`; only after consent. `window.itsshops.track()` for own scripts.
- **Click-to-load embeds:** macro `macros/click-to-load.njk` + script + `click-to-load.css`
  (import it where the macro is used); the iframe loads only after a click on the placeholder.
  `ui-contracts.md` → "Click-to-load".
- **Privacy policy:** with `analytics` + `gtmId` new sections (consent with a settings button, Google Tag
  Manager + Analytics, advertising with `gtmMarketing`) and no "no analytics" claim. Without
  `gtmId` the text is unchanged; "Stand" moves to December 2026 (`PRIVACY_POLICY_UPDATED`).
- Old unused `cookies.*` translation keys replaced by `consent.*` and `clickToLoad.*`.
- **Mail provider Brevo:** `EMAIL_PROVIDER=brevo` + `BREVO_API_KEY`; mails carry HTML + text part,
  attachment, Reply-To, BCC and custom headers (checked with real sends). Turn off open/click
  tracking in the Brevo account. The privacy policy names Brevo (processing in the EU).
- **Mail without SDKs:** Resend and Mailgun now call their REST APIs with `fetch`; `resend`,
  `mailgun.js` and `form-data` are no longer dependencies (smaller, faster cold starts of the mail
  functions). `sendMail` / `SendMailParams` unchanged. All three providers checked with real sends
  (attachment, Reply-To, BCC, `List-Unsubscribe`).
- **Default mail provider is now `resend`** (was `mailgun`), in the functions and the privacy
  policy; an unknown `EMAIL_PROVIDER` makes every send throw (the error lists the three values).
- **Upgrading:**
  - Mail: a shop that relied on the old default (`EMAIL_PROVIDER` unset, sending via Mailgun) must
    set `EMAIL_PROVIDER=mailgun`. Env otherwise unchanged. The `!node_modules/mailgun.js/**`
    exclude in `netlify.toml` can be dropped (not required).
  - Nothing for sites without `analytics` (only the privacy policy's "Stand" date moves).
  - Turning on `analytics` (core-front + core-back): import `consent.css` (without it the banner
    never hides); a **footer override** must include
    `{% include "core/partials/consent-open.njk" %}`; style `.consent-banner` and `.consent-open`;
    add hosts the container's tags load to `headers.extra`; give GA4 tags GTM's additional consent
    check `analytics_storage`, all other tags `ad_storage` (`ui-contracts.md` → "The GTM container"); set `gtmMarketing` if the container has ad tags.
  - A site that overrides `privacyPolicy.*` (frozen wording): diff against the new keys
    (`overview.*Tracking`, `consent`, `analytics`, `advertising`, `storage.introTracking`,
    `outroTracking`, `items.consent`, `consentButton`) if it ever sets a `gtmId`.
  - A site that overrode `cookies.*`: the keys are gone (none of the active sites did).

## 7.5.1

No customer change needed.

- **Fixed: express checkout (Apple/Google Pay) billed the shipping address.** On delivery the
  wallet sheet now asks for the billing address too (`billingAddressRequired: true`); the order
  stores it as `billingAddress` (invoice, mails, `wc-api` `billing`) and Stripe gets it as the
  payment method's billing details, the shipping address as `shipping`. A gift order no longer
  puts the recipient on the invoice. A missing/incomplete wallet billing address falls back to
  the shipping address, as before.
- **Billing country: every country.** The checkout's billing country select (delivery,
  "different billing address") lists every ISO country — the shop's tax countries first, then
  the rest by name. The shipping country keeps the tax countries; VAT still follows it.
- Internal (client scripts, not exported): `allCountries(taxCountries, locale)` moved to
  `src/shared/countries.ts`; `confirmPaymentWithDetails` takes `{ email, billing, shipping? }`
  (replaces the `withShipping` flag); the express `onCreatePayment` input has `shipping` (was
  `address`) + optional `billing`.

## 7.5.0

Pair with core-back 8.4.0 — it moves to VinoFact API `2026-12-03` too (both cores speak the
same date) and adds the product `slug` this version reads.

- **VinoFact API `2026-12-03`.** The wine `description` now keeps its line breaks (before,
  VinoFact joined the lines without a space: "…am Gaumen.Langer Abgang").
- **Fixed: VinoFact description rendered unescaped.** `productDescription` output
  `wine.description | safe`, as if it were HTML; it is plain text. It now goes through
  `paragraphs` (escaped, blank line → new paragraph, single newline → `<br>`). The meta
  description / JSON-LD fallback collapses its whitespace.
- **New VinoFact fields** (opt-in via `vinofact.fields`): `cuvee`, `tastingNote`, `foodPairing`
  (plain text), `cellarTexts`, `additionalTexts` (`{ headline, text }[]`, `text` is Markdown) —
  data only, no core markup. New type `VinofactFreeText`.
- **`wine.varietalSummary`**: "Cuvée" for a blend (`cuvee`), else the varietal names joined with
  ", ", else `null` — for cards and cart subtitles. New translation `product.wine.cuvee`.
- **Product URL-Name:** core-back's new optional product `slug` replaces the title as the base
  of the product address (`<slug>-750ml-2024`), e.g. for two products with the same name that
  got `-2` before. A variant's own title still wins; unset = addresses unchanged.
- **Fixed: dead links in the cart.** A cart line stored the product URL of the page it was added
  on; after a slug change it pointed nowhere, and after a language switch to the other language.
  `/cart-prices.json` now carries every variant's URL per locale (`urls`), and the drawer
  replaces the stored ones when the map arrives (`refreshUrls`).
- **Fixed: a soil listed twice** ("Löss, Kalk, Löss"). VinoFact stores a soil per layer
  (topsoil, subsoil), the API returns only the soil; `wine.terroir.soils` now has each name once.
- **Wine list labels in singular / plural:** `productWineDetails` passes `count`, so
  "Rebsorte" / "Rebsorten", "Boden" / "Böden", "Auszeichnung" / "Auszeichnungen" (also
  classifications, quality grades; en too). New keys `product.wine.<list>_other` (`_one` for
  `awards`, `certificates`); the existing keys are unchanged, so a call without `count` reads as
  before.
- **New `markdown` filter**: restricted Markdown for the free texts (raw HTML escaped, newline →
  `<br>`, no headings/images/code blocks/tables, links same-tab). `markdown-it` is now a direct
  dependency.
- **Fixed: product JSON-LD in a shop without checkout.** With `features.shop.checkout: false`,
  product pages still published an `Offer` (price, `InStock`) — a price the page may not show and
  a purchase the site doesn't offer, which Google counts as misleading structured data. Such a
  shop now gets no `Offer`, and so (as with price 0) no `Product`/`ProductGroup` either — only
  the `BreadcrumbList`. Shops with checkout are unchanged.
- **Upgrading:**
  - Check a product page with a multi-line VinoFact description — it now shows paragraphs and
    line breaks.
  - A template that outputs `wine.description | safe` itself: change it to
    `wine.description | paragraphs | safe`.
  - Cards / cart subtitles that join `wine.varietals` names can use `wine.varietalSummary`; add
    `cuvee` to `vinofact.fields` for "Cuvée".
  - New texts: add `tastingNote`, `foodPairing` (render with `paragraphs`) or `cellarTexts`,
    `additionalTexts` (headline at the right heading level, `text | markdown | safe`) to
    `vinofact.fields` and to your own template.
  - Templates of your own that print these wine list labels: add `count` (list length) to the
    `trans` call for the plural.

## 7.4.0

Pair with core-back 8.x (no core-back change).

- **Fixed: customer `tsc` errors in core's client scripts.** A customer typechecking with
  `moduleResolution: NodeNext` got TS2835 ("Relative import paths need explicit file extensions")
  in `dist/scripts/index.ts`, and behind it missing `../types/data` modules. Relative imports in
  `scripts/`, `shared/` and `types/` now carry `.js`, `src/types` ships to `dist/types`, and
  `SearchImageData` moved to `types/data.ts` (still exported from the package root). No runtime
  change.
- **Own `EleventyConfig` type** (exported) instead of the `11ty.ts` package: Eleventy 3 has no
  type declarations, and `11ty.ts` typed filters as string-only (and only showed up when core was
  `npm link`ed). Filters/shortcodes may return anything now, without casts.
- **Upgrading:** nothing to change. A customer's own `src/assets/scripts/` should use `.js` on
  relative imports too (`import('./map.js')`).
  A customer that installed `11ty.ts` itself can remove it, and drop `as any` casts on its own
  `addFilter` calls in `eleventy.config.mts`.

## 7.3.1

Pair with core-back 8.x (no core-back change).

- **Fixed: Presentation inside Sanity's Dashboard.** The preview's `frame-ancestors` now also
  allows `https://www.sanity.io`: the Dashboard embeds a registered Studio, and `frame-ancestors`
  checks every ancestor, so the preview was refused ("Unable to connect to visual editing"). The
  CORS allowlist is unchanged.
- **Preview of versions:** a perspective stack from Presentation (a release or a Content Agent
  proposal, e.g. `agent-…,drafts`) is passed through instead of falling back to `drafts`, so a page
  the Content Agent proposed renders in the "Proposed changes" view. Malformed or reserved values
  (`raw`) still preview drafts.
- **Upgrading:** nothing to change.

## 7.3.0

Pair with core-back 8.x (no core-back change).

- **Module templates get `_moduleIndex`** (0-based position, next to `_isFirstModule`) from
  `core/partials/modules.njk` — e.g. to load a grid's first images eagerly only when the module
  sits near the top of the page (LCP).
- **Fixed: variant selector without visible labels.** `showLabels: false` now keeps each
  axis label as `sr-only` text — before, the label wasn't rendered and the select's
  `aria-labelledby` pointed nowhere (no accessible name).
- **Form fields named:** the variant selects, the search input, the filter checkboxes and price
  fields and the checkout's "billing = shipping" checkbox now have a `name` (Chrome's "form field
  has neither an id nor a name" issue); a test keeps every core field named.
- **Fixed: cart item image size.** The `cartItem` macro's image carries `width`/`height` from
  `imageSizes.cart` — in checkout and on the order thanks page it had none (layout shift when it
  loaded). If a shop's `.cart-item__image` CSS sets only `max-width`/`max-height`, checkout and
  thanks rows now get the drawer's image box.
- **Upgrading:** nothing to change.

## 7.2.0

Pair with core-back 8.2.0 (`shopSettings.showNonVintage`) for the Studio side; the frontend
part works on its own.

- **Non-vintage (N.V.) wines:** a vintage of `"N.V."` sorts after the years, then other text,
  then none — the vintage variant axis, the vintage filter values and `sortByVintage` /
  `representativeVariant` (which still picks the newest year). Before, "N.V." sorted before the
  years. Vintage sorting ignores stega characters in preview builds. schema.org leaves out
  "Jahrgang" for "N.V.".
- **New CLI command `itsshops sanity vinofact-vintages [--dry-run] [-y|--yes]`:** sets
  `wine.vintage` of every VinoFact wine variant from VinoFact (year, or "N.V." / none per the
  shop's `shopSettings.showNonVintage`), drafts and release versions included. Each change gives
  that variant a new URL. Needs `VINOFACT_API_TOKEN` + `VINOFACT_PROFILE_SLUG`.
- **`wine.year`** (VinoFact's raw year, when a shop lists `'year'` in `shop.vinofact.fields`) is
  VinoFact's leftover year for non-vintage wines — templates should show `wine.vintage`.
- **Upgrading:** nothing to change. A template that sorts by `wine.vintage` itself (e.g. Nunjucks
  `sort(…, 'wine.vintage')`) puts "N.V." first — use `sortByVintage` instead.

## 7.1.1

Pair with core-back 8.x (no core-back change). Nothing to change on upgrade.

- **Fixed: sharp tall images with a box fit.** The `srcset` cap compared every entry with the
  source *width*. With `fit: 'max'`/`'clip'` and a fixed height, a tall image (e.g. a 479×2048
  bottle shot in an 8:11 box) is bound by its height, so it was capped at the 479 px box and
  served ~150×650 px for a large box. The tighter side now decides; width-bound images and
  presets without `fit` keep their URLs.

## 7.1.0

Pair with core-back 8.x (no core-back change).

- **Cart drawer shows current prices.** Each build writes `/cart-prices.json` (`cms.cartPrices`,
  `buildCartPrices`: variants with a running price discount → regular, current, end day). The
  drawer fetches it once per page and shows the struck regular line total + the current one, and
  sums current prices; an entry drops at the shop's midnight after its end day, or when the
  stored regular price differs. Display only: `CartItem.price`, server sync and checkout are
  unchanged (checkout: regular subtotal + discount rows). `fillCartItem` takes an optional 5th
  argument `currentUnitPrice`. New `CartPrices` type. Drawer note (`cart.subtotalNote`) now says
  shipping, quantity discounts and codes are calculated at checkout.
- **Fixed: drawer and checkout keep focus on −/+/remove** (WCAG 2.4.3). Rows are updated in
  place, not rebuilt (`scripts/cart-rows.ts`), so a focused button survives a quantity change
  (checkout: also the debounced calculate) and the qty `<output aria-live>` is announced; removing
  a line moves focus to the next line's remove button (else previous, else the drawer / the empty
  checkout message). A customer script that relied on fresh row nodes per update must re-check.

**Upgrading**
- A shop overriding `macros/cart.njk` adds, before the `price` span:
  `<s class="cart-item__price-regular" data-cart-price-regular hidden><span class="sr-only">{{ 'product.price.regular' | trans }}: </span><span data-slot="regular-price"></span></s>`
  and `<span class="sr-only" data-cart-price-now hidden>{{ 'product.price.now' | trans }}: </span>`
  (without them the drawer shows the current price, no struck one).
- Customer CSS: `.cart-item__price-regular` is a new flex child of `.cart-item__row` before
  `.cart-item__price` — style it (muted) and, when the price pushes itself to the end with
  `margin-inline-start: auto`, move that to the struck price while it shows (starter `cart.css`).
- Check that nothing customer-side sets a long `Cache-Control` on `/*.json` (`netlify.toml`
  `[[headers]]`) — the map must revalidate.

## 7.0.0

Pair with core-back 8.0.0 (date-only discount periods, compare-at price removed).

- **Automatic discounts show on products.** Unconditional automatic items/order discounts
  (items, or order + percent; no minimum, no redemption limit; a period is fine) are the shown
  price: struck regular price + current price + discount name ("Adventaktion −10 %"), per-litre
  from the current price, an "Aktion" badge. Threshold discounts (minimum quantity / subtotal)
  show as a hint on the product page ("Ab 6 Flaschen: Kistenrabatt −10 %"). Codes never.
  Checkout's pipeline decides (stacking, largest saving, shop exclusions) — the build only
  displays. New `ResolvedVariant.pricing` (`current`, `discounts`, `saving`, `percent`,
  `validTo`, `hints`); **`price` stays the regular price** (cart, checkout, order unchanged).
- **New macros** (`macros/product.njk`): `productPricing` (price → bundle line → hints, what the
  core card/page call), `productBadges`, `productDiscountHints`, `productDiscountLabel`.
  `productPrice` renders, with a discount, `{class}-regular` (`<s>`), `{class}-amount`,
  `{class}-per-liter`, `{class}-discount` in this order; without one it is unchanged.
- **Core card reworked** (a11y: one tab stop): image link `product-card__image-link`
  (`aria-hidden`, `tabindex="-1"`) around `product_card_image`; the title link
  `h2.product-card__title > a.product-card__link` is the one tab stop (name = title + variant
  label); badges / price are plain text in a new wrapper `product-card__variant-info`. New block
  `product_card_badges`. Core page: badges after the `h1`, `productPricing` in `product__purchase`.
- **Discount periods are date-only** (whole days in `SHOP_TIMEZONE`, start 00:00 to end 23:59
  inclusive); legacy datetimes are read as their shop day until migrated. New
  `CoreConfig.shopTimeZone` (env `SHOP_TIMEZONE`, now also read by the build).
- **New scheduled function `discount-rebuild`** (`./functions/discount-rebuild`): posts the
  site's build hook (`NETLIFY_BUILD_HOOK`) when a discount period starts today or ended yesterday.
- **Compare-at price removed** — field, the "has compare-at price" selector criterion,
  `ResolvedVariant.compareAtPrice`, the `productPrice` branch, `product.price.was`,
  `effectiveCompareAtPrice` (`shared/variant-fallbacks.ts` deleted). `productBundleItemsTotal` no
  longer hides when one was set; its saving is against the current price.
- Price filter (`data-filter-price`, range) and schema.org (`price`, new `priceValidUntil` from a
  discount's end day; shipping rates with the discount for `afterDiscount` thresholds) use
  `pricing.current`.
- New CLI `itsshops sanity migrate-pricing [--dry-run] [-y]`.

**Upgrading:**
- **Card CSS:** `.product-card__link` is now the title link only — layout / hover rules on it move
  to `.product-card` / `.product-card__image-link` (e.g. `.product-card__link:hover
  .product-card__image img` → `.product-card:hover .product-card__image img`); the focus ring on
  `.product-card__link:focus-visible` stays. The price parts sit in `__variant-info` (give it its
  own `gap` — the body's no longer reaches them). Never wrap the card in a link.
- **Collapsed lists:** hide the variant parts with one rule
  `[data-filter-collapsed] .product-card__variant-info { display: none }` (replaces lists of
  `__price` / `__label` / … — new parts would slip through).
- **Renamed class:** the struck price `{class}-compare` → `{class}-regular`
  (`.product__price-regular`, `.product-card__price-regular`).
- **New parts need CSS** (core ships no look): `{class}-discount`, `product-card__badges` /
  `product__badges` (`…-item`, `…-item--discount`, `…-item--{status}`),
  `product__discount-hints`.
- **Overrides:** never print price values; call `productPricing` or its parts. A card override
  that replaces `product_card_price` or a page override that calls `productPrice` +
  `productBundleItemsTotal` itself adds `productDiscountHints` / `productBadges` where wanted.
  Without checkout `productBadges` shows `comingSoon` / `soldOut` / `unavailable` — a card that
  shows no badges empties `product_card_badges`.
- `product.compareAtPrice` → `product.pricing` (e.g. `pricing.saving > 0`); a customer price
  filter reads `product.pricing.current`; `product.price.was` is gone (`product.price.regular`).
- With checkout: wrapper `netlify/functions/discount_rebuild.mts`
  (`createDiscountRebuildHandler()`, `schedule: '5 23 * * *'`) + Netlify env
  `NETLIFY_BUILD_HOOK` (Functions scope, the production site's build hook). Runs on a Netlify
  project's published production deploy — a staging site that is its own project runs it too
  (no hook there → only a warning).
- `SHOP_TIMEZONE` (only if not Vienna) for **all scopes**, builds included.
- **Rollout order:** (1) frontend on core-front 7 deployed → (2) `npx itsshops sanity -e <env>
  migrate-pricing` on the dataset → (3) backend on core-back 8 deployed. A dataset that still
  needs `migrate-discounts` runs that first.

## 6.3.0

- **Removed: the webhook transition for an `orderMeta` written before 6.0.0** (`appliedCoupons`,
  reason `product` / `coupon`). `buildOrder` takes the `orderMeta` as stored;
  `convertLegacyOrderMeta` is gone. The `itsshops sanity migrate-discounts` CLI stays.
  **Upgrading:** a shop whose checkout was live before 6.0.0 must have no unpaid old-shape
  `orderMeta` left — such a checkout, paid now, would become an order without its discount. Check
  (must print `[]`), or wait 30 days after its 6.0.0 release (`order-meta-cleanup`):

  ```bash
  npx itsshops sanity -e .env.production query '*[_type == "orderMeta" && coalesce(count(appliedDiscounts), 0) == 0 && coalesce(count(orderItems[discount > 0]), 0) == 0 && (coalesce(count(appliedCoupons), 0) > 0 || fulfillment.freeShippingReason in ["product", "coupon"] || totals.discount > 0) && !defined(*[_type == "order" && paymentIntentId == ^.paymentIntentId][0]._id)]._id'
  ```

  A shop on a version before 6.0.0 runs `migrate-discounts` first (see 6.0.0). Pair with
  core-back's release that drops the legacy order fields.

## 6.2.0

- **Variant → product fallbacks made consistent** (reference table: `data-layer.md` →
  "Variant → product fallbacks"):
  - **Manufacturers:** a variant whose manufacturer list was emptied (`[]`) now shows the
    product's manufacturers instead of none — on the page and for manufacturer discounts at
    checkout.
  - **Compare-at price:** a variant with its **own price** no longer inherits the product's
    compare-at price (a "was" price could show *below* the current price). A variant without own
    price inherits both as before. A compare-at price is only emitted when it is higher than the
    price (resolver + `productPrice` macro). Discounts with the "has compare-at price" criterion
    no longer match variants with an own price that relied on the product's compare-at price.
  - **Description, non-default locales:** the variant's description falls back to the product's
    in the **same locale** before the default locale (variant[en] → product[en] → variant[de] →
    product[de] → …; blank entries skipped). A variant with only a German description now shows
    the product's English text on the English page — and the meta description follows. Titles
    and variant URLs are unchanged (own variant title still wins in every locale).
  - New `ctx.resolveInherited(variantArr, productArr)` on `ResolveContext` for resolve hooks.
  - Internal: `mergeSeoFallback` renamed to plain ASCII.
  **Upgrading:** nothing to change; check product pages in non-default locales and variants with
  own price under a product with compare-at price.

- **Tracking links in the order mails:** each number in `fulfillment.trackingCode` (several may be
  entered, separated by commas) links to the carrier's tracking page when the shipping method has a
  `trackingUrl` (core-back, e.g. `https://tracking.dpd.de/status/de_DE/parcel/{code}`). The numbers
  now sit right under the intro text (HTML and plain-text part) instead of below the order details.
  Needs core-back with `shippingMethod.trackingUrl`; without it the numbers show as before, unlinked.
- **Shipping mail text** rewritten (de formal/informal, en): "Ihre Bestellung ist verpackt und auf
  dem Weg zu Ihnen." plus a hint to follow the parcel when there is a tracking number (new keys
  `emails.orderShipping.trackingHint` / `trackingHintMany`, `emails.trackingNumbers`).
  **Upgrading:** a shop that overrides `emails.orderShipping.preview/text` keeps its own wording.
- **Mail texts reworked** (de formal/informal, en): English confirmation and processing texts were
  a cut-off sentence ("…confirm your order with the number") — now complete; "Reset passwort" typo;
  no 🍷 (not every shop sells wine), ⚙️ or 🏠 (return) in subjects; delivered, invoice, full
  refund, invitation ("Kundenkonto anlegen" instead of "Webshop beitreten") and registration
  subject reworded; withdrawal receipt intro capitalised after the "Hallo …!" headline; "Spaß"
  spelling (also the account-activated page). **Upgrading:** overridden keys keep their wording.

## 6.1.0

**Fresh public repository.** The git history before 6.1.0 is archived; older tags can no longer be
installed from GitHub — pin `6.1.0` or later. Upgrading from an older version: follow the
"Upgrading" sections below as usual. Pairs with core-back 7.0.1.

- **Docs ship with the package:** `CLAUDE.md` and `.claude/{architecture,decisions,workflows}` are
  in `files`, so a customer's `CLAUDE.md` can import `@node_modules/@itsapps/itsshops-core-front/CLAUDE.md`
  instead of a machine-specific path. Optional: switch the import once this version is pinned.

- **a11y:** the carousel module (`core/modules/carousel.njk`) now has `role="group"` on its root, so
  its `aria-roledescription="carousel"` and `aria-label` are valid and announced (they were ignored on
  a plain `<div>`). No customer change needed.

## 6.0.0

Discounts model: codes and automatic discounts in one line-level pipeline (ADR
`discounts-model.md`). **Needs core-back 7.0.0** (the
`discount` document) and the data migration — release both together (plan → Rollout 4).

- **Discounts** replace coupons: a `discount` document with trigger `code` | `automatic`, target
  `items` | `order` | `shipping`, a product selector (kinds, categories incl. subcategories,
  manufacturers, products, variants, "has compare-at price"), conditions (dates, min subtotal of
  the whole cart or matching items, min quantity, total limit, limit per email), `combinesWith`,
  and shop-wide exclusions (`shopSettings.discountExclusions`). At most one code per order plus
  automatic discounts; the larger saving wins when they don't combine. One pure pipeline in
  `src/shared/discounts/` (exported building blocks), shared by checkout and build.
- **Line-level discounts on the order:** `orderItem.discount` and bundle item `discount` (gross
  cents, whole line), `appliedDiscounts[]` instead of `appliedCoupons[]`. VAT per rate from the
  discounted line parts (no global factor) — may differ by a cent from the old math on mixed
  carts. `fulfillment.freeShippingReason` is `threshold` | `discount` (threshold first; was
  `product` > `threshold` > `coupon`).
- **Product free shipping is an automatic shipping discount.** `grantsFreeShipping` is no longer a
  variant field: `ResolvedVariant.grantsFreeShipping` (and `hasFreeShippingProducts`) is derived
  at build time from enabled automatic shipping discounts without conditions. Templates unchanged.
  Shipping discounts are applied after the method is selected on real prices (the default pick is
  the really cheapest delivery method now), pickup only with `appliesToPickup`.
- **API response:** `appliedDiscounts` (`{ title, code?, trigger, target, amount }`) and
  `notDiscountedVariantIds` replace `appliedCoupons`; `couponError.discountTitle` for the new
  `COUPON_NOT_COMBINABLE`. New error codes `COUPON_NOT_APPLICABLE`, `COUPON_LIMIT_PER_EMAIL`,
  `COUPON_BELOW_MIN_QUANTITY`, `COUPON_NOT_COMBINABLE`, and `ORDER_TOTAL_BELOW_MINIMUM` (a
  `createPayment` below Stripe's €0.50, e.g. after a 100 % code — a clear message instead of a
  Stripe error). Codes match case-insensitively. Types `AppliedCouponResponse`,
  `AppliedCouponSnapshot`, `SanityCouponResult`, `CouponDiscount` removed; `calculateTotals` takes
  the pipeline result; `ValidatedCartItem.selector` replaces `grantsFreeShipping`.
- **Checkout UI:** one totals row per items/order discount (its title, code in the code slot); a
  shipping discount names itself in the shipping row ("Versand (Versandkostenfrei mit Weinpaket)
  kostenlos", a code also with its code: "(Gratis-Versand-Aktion · FREI)"), free shipping reads "kostenlos" instead of "—" (an `order-thanks.njk` override
  needs `data-t-free="{{ 'checkout.fulfillment.free' | trans }}"`); a "Nicht
  rabattiert: …" hint (`[data-checkout-coupon-hint]`, polite live region) when the code skips
  lines; the coupon box ignores automatic discounts; `data-t-discount` is set without
  `shop.coupons` too. Order snapshot `v: 2` (a v1 snapshot from before the release is ignored).
  Express checkout: one wallet line per items/order discount.
- **Mails / invoice PDF:** one summary row per items/order discount (title + amount) instead of
  one "Rabatt" row.
- **wc-api:** line totals from the stored line discounts (no proportional spread). Migrated orders
  give byte-identical output.
- **Webhook:** increments `redemptionCount` on every applied discount with a document — published
  and an open draft, deleted ids skipped. Converts an old-shape `orderMeta` (transition, removed
  ≥ 30 days after the last live shop's release). A re-submitted checkout replaces its `orderMeta`
  (`updateOrderMeta` removed).
- **CLI:** `itsshops sanity migrate-discounts [--dry-run] [--yes]` (`cli.md`).
- **Pickup:** the confirmation/processing mails and the thanks page announce the "ready for
  pickup" mail only when the method's `pickupAnnounceReady` (core-back 7.0.0) is on; otherwise the
  goods can be collected right away (keys `textReadyLater` / `nextStepsPickupReadyLater`). The flag
  travels with the checkout response and the order snapshot.
- **Bundle price line** reads "Statt €X bei Einzelkauf – Sie sparen €Y" (was "Summe der
  Einzelpreise: €X"; en "Instead of €X bought singly – You save €Y", informal "Du sparst"). New
  key `product.bundleSaving`; a project override of `product.bundleItemsTotal` keeps its text and
  gets the saving appended.

### Upgrading

1. Upgrade core-back to 7.0.0 in the same release (its notes: remove `productFreeShipping` from
   `sanity.config.ts`, set `automaticDiscounts` if wanted).
2. Backup the dataset, then `itsshops sanity migrate-discounts --dry-run`, then without
   `--dry-run` — in the release window: frontend built but not published → migrate → publish →
   run it once more (plan → Rollout 4). Non-live shops: just run it.
3. Customer code: anything reading `appliedCoupons`, `grantsFreeShipping` from a query, or
   `CalculateResponse.appliedCoupons` (template overrides, custom scripts) → the new fields.
   Template overrides reading `product.grantsFreeShipping` keep working.

## 5.3.0

Store pickup, locale regions (`og:locale`, opt-in regional formats), wc-api accepted mode,
express-area and layout-shift fixes.

- **`og:locale` is now valid** (`de_DE` / `en_GB` instead of `de` / `en`, which Facebook and
  LinkedIn ignored). Override per locale with the new config field `localeRegions` (e.g.
  `{ de: 'AT' }`). New filter `ogLocale`. No customer action.
- **Opt-in regional formats** via env var `SHOP_FORMAT_LOCALES` (e.g. `de:de-AT,en:en-GB`; build
  **and** functions scope): dates, numbers and prices on the site, in the browser, in mails and
  PDFs. Unset = unchanged output. `i18n.md` → "Language vs. region".
- **Store pickup** (click & collect; needs core-back with the
  pickup shipping method): a published `shippingMethod` with `methodType: 'pickup'` is offered in
  the checkout ("Versand oder Abholung"), for any address country (pickup mode lists every ISO
  country). VAT by the pickup location's country; the order stores the billing address only plus
  `fulfillment.pickupAddress` / `pickupInstructions` / `pickupHoldDays`. Express checkout works
  for pickup (billing address instead of a shipping address). Mails: pickup texts for
  confirmation / processing / ready ("abholbereit", with the deadline) / collected / cancelled
  (not collected); "Abholort" block, "Abholung" totals row, shop mail banner. Thanks page and the
  "Versand & Zahlung" module show the pickup location. wc-api: `pickup_location` shipping line.
  A full refund of an "Abholbereit" order auto-cancels it; the withdrawal receipt says nothing has
  to be returned. `commerce-and-netlify.md` → "Store pickup".
- Without a delivery method `selectShippingMethod` now returns `null` instead of the first method
  (a pickup is only chosen when requested).
- `customer.shippingAddress` is optional on orders (`OrderCustomer`), `fulfillment.pickupLocation`
  is replaced by `pickupAddress` / `pickupInstructions` / `pickupHoldDays`.
- Checkout: optional phone field (`shipping.phone` / `billing.phone`, max 40 chars), printed in
  the mails' address blocks.
- Checkout a11y: the billing fieldset's legend is now its first child (`sr-only`); the visible
  heading is `<p class="checkout__billing-heading">`.
- Cancel mail (every shop): "Den bezahlten Betrag erstatten wir Ihnen … zurück" instead of
  "Falls Sie bereits bezahlt haben, … in voller Höhe" (an order is always paid; "in voller Höhe"
  was wrong after a partial refund).
- Privacy policy texts: "Rechnungsadresse und, bei Versand, Lieferadresse" and the optional phone.
- `src/shared/countries.ts`: the ISO country list (browser-safe), used by the `countryList` filter.
- Theme switch: no layout shift on load. The button is no longer rendered `hidden` and revealed by
  the deferred bundle; the inline head script sets `data-theme-js` on `<html>` before paint and
  `theme.css` hides `.theme-toggle` without it.
- `staticImage`: `width`/`height` now describe the same file. With a `null` preset height the
  height came from the *smallest* srcset entry and the width from the largest, so the browser
  reserved a wrong aspect ratio and the layout shifted once the image loaded (CLS; e.g. a header
  logo). A preset wider than the source now reports the source size.
- Checkout: the express area (`[data-checkout-express]`) starts `hidden` and is shown with the
  "— or —" divider only once Stripe reports an available wallet; with none (e.g. Firefox desktop)
  the element is unmounted. Before, a blank box stayed above the form.
- wc-api: `createWcApiHandler({ completedMeans: 'accepted' })` for an ERP whose `completed` means
  "accepted", not "shipped" (wineNET on Auftrag). The order stays/becomes `processing`, gets
  `erpAcceptedAt` + an `erp/accepted` history entry, no mail; the wc-api keeps reporting it
  `completed` (list filter included), so the ERP sees its own status. `PUT processing` clears
  `erpAcceptedAt`. Default `'shipped'` = unchanged. `.claude/architecture/wc-api.md` → "ERP
  accepted". Needs core-back's `erpAcceptedAt` field / `erp` history type to show in the Studio.

### Upgrading
- Store pickup: pin a core-back with the pickup method fields. Nothing to configure — create a
  pickup method to turn it on. Customers styling `.checkout__section legend` add
  `.checkout__billing-heading` to that rule (done per customer when it
  upgrades), else the billing heading falls back to core's bold text.
- Own email templates (`templates` overrides) reading `customer.shippingAddress` must handle it
  missing (pickup); use `mailKey()` / `pickupExtraLines()` for the pickup texts.
- wc-api: nothing to change (opt-in). wineNET shops: set `completedMeans: 'accepted'` and pin a
  core-back with `erpAcceptedAt`.
- Nothing to change for `staticImage` (its `width`/`height` attributes just become right) or for
  headers that include `overridable/partials/theme-toggle.njk`. An own
  toggle markup with `hidden` still works but still shifts — drop `hidden` and keep the
  `.theme-toggle` class.

## 5.2.0

VinoFact on its dated API (ADR `decisions/vinofact-dated-api-version-in-code.md`):
- VinoFact: dated API `v2026-11-14` (alts per language). The build requests
  `<origin>/api/graphql/v2026-11-14/` (`VINOFACT_API_VERSION` in `src/data/vinofact.ts`); image
  `alt`s (certificates, bottle image) are selected per locale and resolved to the page locale's
  string, `null` when VinoFact has none (`VinofactImage.alt: string | null`).
- `VINOFACT_API_URL` is optional — only its origin is used, default `https://www.vinofact.com`.
  The integration needs `VINOFACT_API_TOKEN` + `VINOFACT_PROFILE_SLUG`.
- The unused config field `features.shop.vinofact.integration` is removed — the connection comes
  from env only (type `VinofactInput` = `{ enabled, fields? }`).
- schema.org no longer falls back to the VinoFact bottle image: product `image` =
  `seo.shareImage` → variant image → product image, else none.

### Upgrading
- Nothing to change. Existing `VINOFACT_API_URL` values keep working (their path is ignored); remove
  them from the env once this version is live there (plan → Rollout step 5). No live shop queries
  `bottleImage`; every production wine variant has a Sanity image (checked 2026-11-14).

## 5.1.0

Products that make the whole order ship free (pairs
with core-back 6.1.0's `shop.productFreeShipping`): a variant with `grantsFreeShipping` makes every
delivery method free for the whole order; the order stores why shipping was free
(`fulfillment.freeShippingReason`: `product` / `threshold` / `coupon`); cards show
"Versandkostenfrei", the product page's tax line reads "Inkl. MwSt. / Versandkostenfrei", the
"Versand & Zahlung" module adds a sentence while such a variant is active; schema.org publishes
shipping 0 for it.

### Upgrading
- A full `overridable/product/container.njk` override: switch the tax line to
  `{{ ('product.taxFreeShippingInfoText' if product.grantsFreeShipping else 'product.taxShippingInfoText') | trans }}`.
- A card override that replaces `product_card_price`: add
  `{{ productFreeShipping(product, class="product-card__free-shipping") }}` (import it from
  `macros/product.njk`; gate on `coreConfig.features.shop.checkout`).
- Bundles show "Summe der Einzelpreise: €X" under the price when their items cost more singly
  (`bundleItemsTotal`, macro `productBundleItemsTotal`; hidden when `compareAtPrice` is set). A
  full `overridable/product/container.njk` override: add `{{ productBundleItemsTotal(product) }}`
  after `productPrice` (import it from `macros/product.njk`); a card override that replaces
  `product_card_price`: add it with `class="product-card__bundle-total"`. Style
  `.product__bundle-total` / `.product-card__bundle-total`.
- Bundles match the product-list filters by their items' attributes (colour, grape, vintage, size,
  option groups, categories — "contains a …"). Category pages still list a bundle by its own
  categories. Before, any non-price filter hid every bundle. No template change.
- Nothing else: without flagged variants and bundles nothing changes.

## 5.0.0

Security hardening: draft preview
behind Sanity's preview secret, refunds by order id with a server-side idempotency key,
constant-time secret checks, a safe login redirect, wc-api input guards — plus the menu-levels
change below. Release together with core-back 6.0.0 — per customer, frontend and backend in the
same session (refund contract).

### Upgrading
- **New function wrapper** `netlify/functions/preview_enable.mts`:
  ```ts
  import type { Config } from '@netlify/functions'
  import { createPreviewEnableHandler } from '@itsapps/itsshops-core-front/functions/preview-enable'
  export const config: Config = { path: '/api/preview-enable' }
  export default createPreviewEnableHandler()
  ```
  and widen `preview.mts`'s path to
  `['/api/preview/:locale', '/api/preview/:locale/:documentType/:documentId']` (the short form is
  Presentation's start page → home page). Without them Presentation shows "Preview session
  expired" / a blank iframe.
- **Netlify env (Functions scope), per frontend project:** `PREVIEW_SESSION_SECRET` (new, ≥ 32
  random bytes) and a **new** `SERVER_FUNCTIONS_SECRET` (the old one was in the public Studio
  bundle — enter the new one in the Studio's Integrations dialog too). Generate each separately for
  staging and production. `SERVER_FUNCTIONS_ALLOWED_ORIGINS` (the Studio origin) now also sets the
  preview's `frame-ancestors`. Local frontend `.env`: add `PREVIEW_SESSION_SECRET`.
- **`payment-refund` takes `{ orderId, amount?, expectedRefunded? }`** (was
  `{ paymentIntentId, amount? }`) and 404s a non-order id; needs core-back ≥ 6.0.0, which sends
  it. `expectedRefunded` ≠ Stripe's live refunded total (another tab/editor refunded meanwhile) →
  409 `REFUND_CONFLICT`, nothing refunded; a replayed idempotency key too.
- `preview` answers without a session with a loader page (200) or 401 — draft renders need the
  Presentation flow; a direct `/api/preview/…` link no longer shows drafts.
- After a **hash-only** pin, deploy with "Clear cache and deploy site"
  (`.claude/workflows/consuming-core-and-deploy.md` → "Netlify build-cache gotcha").

### Changed
- Withdrawal receipt for a **matched** record whose submitted email differs from the order's (an
  editor assigned it): sent to **both** addresses as two mails (before: the order's only).
  `order-withdraw-notify` returns `recipients`. Nothing to change. Why:
  `.claude/decisions/withdrawal-receipt-to-both-addresses.md`.

### Security
- `preview`: session token (sessionStorage + `x-preview-session`), params allowlisted, perspective
  limited to `published`/`drafts`, no input echoed into HTML (was a reflected-XSS risk),
  `frame-ancestors` + `noindex` + `no-store` on every response.
- `requireServerSecret` and `wc-api` compare credentials in constant time; `wc-api` 401s a
  malformed Basic header (was 500), accepts secrets containing `:`, 400s an invalid
  `after`/`before` (was 500).
- Login `?next=` only redirects to same-origin paths (`src/shared/safe-redirect.ts`).

### Upgrading (menu levels)
- `menu.maxDepth` now counts menu **levels, top level included** (as core-back): the query
  fetches `maxDepth − 1` levels of `children`. Flat menus (default `1`) fetch none; a project
  with submenus sets `2` (before, `2` fetched one empty level too
  many). A project with submenus that relied on the default `1` must set `2`.

### Fixed
- `/<locale>/search.json` is written only when the product search is configured (shop on +
  `extensions.search`). Before, every site wrote one empty `[]` file per locale. New derived
  flag `features.shop.search` (resolved config only, not customer input) gates
  `search-index.njk` in `src/config/templates.ts`. Nothing to change for customers.

## 4.0.0

CSS split by feature (`core.css` removed), cascade layers, UI contracts, theme switch from
itsapps, menu/header/footer a11y fixes.

### Upgrading
- **`dist/core.css` is gone.** Replace its `@import` with `base.css`, plus `carousel.css` if the
  carousel module is used, plus `shop.css` if the site renders the cart sidebar (`shop.checkout`),
  `withdrawalPolicyModule`/`shippingInfoModule` or a `[data-filter-panel-modal]` panel. The compact
  warranty notice moved to `checkout.css` (nothing to change if you import it).
- New entry pattern (recommended): core files in `layer(reset)` / `layer(core)`, Tailwind and
  `utilities.css` from core (delete local `tailwind/` + `utilities/` copies). `utilities.css`'s
  wrapper falls back to `90rem` — set `--wrapper-max-width` if yours differed. With layers your
  bare element/global rules (`a`, `input, select`, `:focus-visible`) beat core's class rules —
  `templates-and-assets.md` → "Cascade layers"; check with
  `.claude/workflows/compare-customer-builds.md`.
- The cart sidebar's checkout link (core-only template) now also has `btn` — check that your `.btn`
  rules suit `.cart-sidebar__checkout`.
- Default header only (customers with their own header: nothing): the cart toggle is now
  `partials/cart-toggle.njk` without `aria-label` (sr-only label + count) — check `.cart-toggle`
  styles.
- `reset.css` now hides every `[hidden]` element with `display: none !important` (except
  `hidden="until-found"`). An element that carries `hidden` but was visible through an own
  `display` rule is now hidden. Show it via a class instead. Own `&[hidden] { display: none }`
  patches can go.
- Dark mode (`colorScheme` 'light dark' or 'dark'): the dark `theme-color` meta tag now uses the
  new `manifest.themeBgColorDark` (default `themeColor`, so unchanged until set). Set it to the
  dark page background; `themeColor` stays the web app manifest's brand colour.

### Added
- Submenu disclosure (`submenu.ts`, `[data-submenu-toggle]`) for core's default header.
- `overridable/partials/cart-toggle.njk`; `{% block product_image %}` in the product container.
- `utilities.css`, `tailwind-components.css`, `tailwind-utilities.css`, `base.css`,
  `carousel.css`, `shop.css`.
- Colour-role fallbacks in core CSS; build warning for undefined `--color-*` without fallback.
- `btn--secondary` on the checkout's coupon buttons; an own class next to `btn` on every form/flow
  button (`user-login__submit`, …); `btn` on the cart sidebar's checkout link.
- `.claude/architecture/ui-contracts.md`.
- Theme switch in core (from itsapps): `overridable/partials/theme-toggle.njk` (+
  `theme-toggle-icons.njk`), `scripts/theme-toggle.ts`, `theme.css`, translation `theme.dark`.
  Only with `colorScheme: 'light dark'`; the default header includes it. The inline theme script
  keeps the `theme-color` meta tags on an explicit choice (browser chrome follows the toggle).

### Fixed
- Menu state after a resize (`menu.ts`): the default inline menu stayed inert after a mobile
  open/close; an overlay whose burger disappears stayed open with the page inert.
- Default header: no burger without a main menu; logo name = visible title (WCAG 2.5.3); cart
  button only with checkout and not on the checkout page, count announced; `aria-current` on
  sub-links. Default footer: `aria-current` on internal links, translated label
  (`navigation.footerMenu`).
- Gallery thumbs expose the selected image (`aria-current`).
- Inline theme script: no uncaught error when `localStorage` is blocked (falls back to the
  system theme).

## 3.11.0

Pairs with **core-back 5.4.0** (history type `mail`) — release core-back first.

### Upgrading
- Take it together with core-back 5.4.0, so the Studio knows `mail` history entries before they
  appear. Nothing else to change.

### Added
- **Mail history entries:** every customer order mail appends a `statusHistory` entry
  (`type: 'mail'`, `status` = mail type, the customer message) after a successful send — the Studio
  shows which mails the customer got. New `SendOrderNotificationOptions.historySource` (default
  `admin`; the webhook confirmation passes `system`, the wc-api shipping mail `wc-api`). New
  `appendOrderHistory` in `services/sanity.ts`. Old orders have none (no migration).
- The withdrawal receipt appends a `mail` entry (`status: 'withdrawalReceipt'`) to the linked
  order — `system` from the web form, `admin` from the Studio; `WithdrawNotifyOptions.historySource`.

### Fixed
- `itsshops sanity delete` also removes the types' drafts and release versions (reads with
  `perspective: 'raw'`; before, it saw published documents only and left drafts behind). The
  per-type line counts them. `query` / `count` still read published documents.

## 3.10.0

Pairs with **core-back 5.3.0** (`order.refunds` / `orderRefund`, orders `liveEdit`) — release
core-back first.

### Upgrading
- **Stripe webhook endpoint:** add the event **`refund.updated`** (test and live mode) next to
  `payment_intent.succeeded` and `charge.refunded`. Optional — without it a refund's status stays as
  of its creation (a refund that fails later still counts as refunded).
- Orders refunded before this version have no `refunds` until their next refund event; to fill
  them at once, run `syncOrderRefunds(paymentIntentId)` for their PaymentIntents (old refunds
  then show source `stripe`).

### Added
- **Refunds stored on the order** (`order.refunds`): rebuilt from Stripe by `syncOrderRefunds`
  (`lib/order-refunds.ts`) after `payment-refund`, on `charge.refunded` (before the status update)
  and on the new **`refund.updated`** webhook (pending → succeeded / failed / canceled; a failed
  one logs `Refund failed asynchronously`). Studio refunds are tagged
  `metadata.itsshopsSource = 'studio'`. Survives simultaneous webhooks (revision via the document
  endpoint, unchanged lists aren't written, conflicts retried).
- Refund mail text `emails.orderRefunded.textRemainder` (de, de informal, en): a full refund after
  partial ones names the remainder and the total.

### Changed
- **Refund mails state the right amount:** explicit `refundAmount` ?? the latest stored refund ??
  (full refund only) the grand total. The partial mail without any → 400; the full mail from
  "Send mail" while the stored refunds don't cover the total → 400. Their texts name the order.
- **Order number in every order mail subject** ("Bestellung 000015 versendet 📦", "Zahlung
  teilweise zurückerstattet – Bestellung 000015 💶", …). `subjectFor(ctx, mailType, order?)`
  fills `{{orderNumber}}`. Customer translation overrides of `emails.*.subject` don't get it.

### Fixed
- The plain-text part of the refund mails contained a literal `{{amount}}`.

## 3.9.0

Pairs with **core-back 5.2.0** (order snapshot type `orderItemBundleItem`, bundle validation) —
release core-back first.

### Added
- **Bundle VAT from its items:** a bundle's price is split over its items by their single sale
  prices (whole cents, last item takes the remainder) and each share is taxed at the item's own
  rate (variant → product → shop default). The bundle's own tax category is no longer used. VAT
  breakdown, shipping VAT (`dominantItemVatRate`) and coupons run over the parts (`vatParts`).
- **Bundle contents on the order:** `orderItem.bundle.items[]` (`variantId, productId, title,
  subtitle, sku, quantity` per bundle, `price` share of one bundle, `vatRate`, `vatAmount`). Mails
  list them under the bundle line (nested list), the invoice PDF one line per item with its VAT
  rate; the bundle's subtitle isn't repeated there. Older orders render as before.
- **wc-api:** a bundle is sent as its items, as ordinary line items with the same
  `product_id`/`variation_id` as when bought loose (bundle in `meta_data`: `_bundle_title`,
  `_bundle_sku`, `_bundle_variant_id`). Line ids are unique per order. Older orders unchanged.
- **Checkout reports cart changes** (every kind): after each calculation the stored cart takes the
  server's prices, capped quantities and bundle contents and drops unavailable items; a notice
  above the summary says what changed (`checkout.changes.*`, `role="status"`, event
  `checkout:cart-changed`). If something changed — or the total differs from the one shown —
  when paying (manual or Apple/Google Pay), the payment isn't confirmed and the customer is asked
  to confirm again.
- Resolved-only variant status `unavailable` (label `product.states.unavailable`, "Derzeit nicht
  erhältlich" / "Currently unavailable") for an active variant without any price (own or the
  product's) and a bundle with an unpriced item; `productPrice` renders nothing without a price.

- **Invoice PDF states VAT per rate:** one row per rate below the total ("13 % MwSt. von 122,81 €
  netto: 15,96 €", shipping included, from `totals.vatBreakdown`), and every line shows its rate
  ("0,75l, 2025 · 13 % MwSt."; bundle items each their own). Before, only the VAT total was
  printed (AT § 11 UStG / DE § 33 UStDV need the rate). New keys `emails.order.summaryVatRow`,
  `emails.order.vatRateShort`. Customer `invoicePdf` overrides don't get it automatically.

- Notify option `invoices: false` (`createNotifyHandler`, also `notify` of the webhook): for a
  shop whose invoices come from another system (e.g. wineNET) — the `orderInvoice` mail and
  `attachInvoice` are refused with 400, so no second invoice with core's numbering goes out. Pair
  with core-back `features.shop.invoices: false`.

### Changed
- A bundle with no items, a missing (archived/unpublished) or non-active item is sold out on the
  page (cards, product page, pickers, search, schema.org) and refused at checkout (was a 500 for
  a dangling item).
- A bundle's subtitle is always composed from its current items at checkout (the cart's is
  ignored). `addToCartButton` writes `data-bundle-key` for bundles.
- `resolveBundleWeight` uses an item's explicit weight first (like `resolveVariantWeight`).
- Subtitles composed by checkout (bundle items; loose lines without a client subtitle) use
  `addToCartButton`'s default format: wine "0,75l, 2025" (was "2025 · 750 ml"), options "Rot, L"
  (was "Farbe: Rot · Größe: L"). The volume unit comes from the new optional function config
  `units.volume` (default `l`) — set it in the payment wrapper when `itsshops.config` sets another
  unit. `formatVolumeMl` moved to `src/shared/format-volume.ts` (still exported from the package).
- `ValidatedCartItem.bundleItems[]` / `ValidatedCartItemResponse.bundleKey`: new fields (see
  `src/netlify/types/checkout.ts`, `src/shared/checkout-api.ts`).

### Fixed
- Apple Pay / Google Pay hung ("IntegrationError: The amount … is less than the total amount of
  the line items") when the wallet's calculation differed from the page's — another country's
  shipping or a price changed since the page calculated: the Elements amount now follows the
  sheet's total (restored on cancel), and a failing answer rejects the sheet instead of hanging.
- The partial-refund mail ("Teilbetrag von …") sent without `refundAmount` (e.g. from the Studio's
  "Send mail" action) stated the order total. It is now refused with 400 without an amount; core-back
  5.2.0's "Send mail" asks for it. The status dialog's refund flow always passed it.

### Removed
- Translation key `checkout.itemsUnavailable` and the checkout's `data-t-items-unavailable`
  (replaced by the change notice). `cart-store`'s `syncPricesFromServer` → `syncCartFromServer`.

### Upgrading
- Template overrides that branch on `product.status` and show nothing for other values must also
  handle `unavailable` (label `('product.states.' + product.status) | trans`), and a price printed
  without `productPrice` should be guarded with `{% if product.price %}` (e.g. in a
  `product/card.njk` + `container.njk` override).
- Don't pass a custom `subtitle` to `addToCartButton` for a bundle — checkout composes it and would
  report a custom one as "contents changed".
- A custom checkout template that replaces `core/components/checkout.njk` needs the
  `[data-checkout-changes]` region and the `data-t-changes-*` labels (extending it is enough).
- Shops with bundles: every bundle item needs a price (own or its product's), or the bundle shows
  "Derzeit nicht erhältlich" and checkout refuses it.

## 3.8.0

Pairs with **core-back 5.1.1** (shows "Gratis-Versand Berechnung" on coupon shops).

### Added
- `@itsapps/itsshops-core-front/functions/utils`: re-exports existing Netlify helpers for
  customer-only functions — `sanityClient`, `fetchEmailSettings`, `buildEmailShopSettings`,
  `sendMail` (+ `SendMailParams`, `SendMailResult`), `validateEmail`, `normalizeEmail`,
  `prepareSubscription`, `confirmSubscription`, `serverT` (core translations only), `success`,
  `badRequest`, `errorResponse`, `methodNotAllowed`, `ErrorCode`, `log`. No new behaviour.
- `renderSimpleEmail({ locale, settings, headline?, text, cta?, footerLink? })` in the same export
  (+ types `RenderSimpleEmailInput`, `EmailShopSettings`): renders core's `SimpleEmail` in the
  shop's email layout to HTML, so customer mails look like core's own.

### Changed
- Privacy policy: on a site with newsletter but neither checkout nor `users`, the "E-Mail-Versand"
  section no longer mentions account confirmations (new key `privacyPolicy.email.textNewsletterOnly`,
  legal basis consent). `PRIVACY_POLICY_UPDATED` → 2026-11.
- The functions' `sanityClient` is created on first use instead of at import (like the Supabase
  and Stripe clients). Importing a function or helper no longer needs `SANITY_*` env; a missing
  env var now throws on the first Sanity call. Callers are unchanged.

### Fixed
- Free shipping: an unset `shopSettings.freeShippingCalculation` now means `beforeDiscount` (was
  `afterDiscount`) — checkout (`payment-create`), schema.org shipping details and `cms` settings.
  A coupon no longer pushes an order back under the free-shipping threshold printed on the
  "Versand & Zahlung" page. The Studio hid the field on coupon-only shops (fixed in core-back),
  so their value was unset.
- `payment-refund` rejects a non-integer `amount` with 400 (was passed on to Stripe).

### Upgrading
- Coupon shops with the field unset switch to
  "free shipping before discount". To keep the old behaviour, set "Gratis-Versand Berechnung" →
  "Nach Rabatt" in the Studio.

## 3.7.0

Pairs with **core-back 5.0.0** (`category.description` becomes `i18nText`).

### Changed
- The category page renders `category.description` through `paragraphs`: blank lines start a new
  `<p>`, single line breaks become `<br>`. The wrapper is now `<div class="category-description">`
  (was `<p class="category-description">`) — paragraph spacing (e.g. `.category-description > * + *`)
  is up to the customer CSS.

### Upgrading
- Restyle `.category-description` if your CSS assumed a `<p>`. Overrides that print
  `category.description` / `cat.description` directly keep working but show one paragraph — use
  `{{ … | paragraphs | safe }}` in a `<div>` for multiple paragraphs.
- Existing category descriptions need a data fix in the Studio (see core-back CHANGELOG).

## 3.6.4

### Changed
- A failed VinoFact request now **fails the build** instead of publishing the shop without wine
  data. Before, a network error only logged a warning and every variant rendered without VinoFact
  fields. Transient failures (network error, 30 s timeout, 429, 5xx, unparsable body) are retried
  once after 3 s; 401/other 4xx/GraphQL errors fail right away. Wine IDs VinoFact doesn't return
  are listed in a warning (the build continues).

### Upgrading
- Nothing to change. A VinoFact outage during a deploy now shows as a failed Netlify build (the
  previous deploy stays live) — retry the deploy once VinoFact is reachable.

## 3.6.3

### Fixed
- Since 3.6.1, `image` / `preload` / `imageSrcsetData` threw (`Cannot read properties of undefined
  (reading 'endsWith')`) for images that weren't run through a resolver — e.g. portable-text image
  blocks a customer renders straight from the query (`asset->{ _id, … }`, no `_ref`). The SVG
  check now accepts `_ref` or `_id` (a customer's `richContentModule` failed to build).
  The image functions' types say so too: they take a new `SanityImageInput` (asset with `_ref`
  or `_id`) instead of `ResolvedImage`, which is still accepted unchanged.
- Sanity images with an editor crop keep the crop's aspect ratio for `null`-height preset entries
  (`image`, `preload`, `imageSrcsetData`, incl. the `<img>` `width`/`height`). The ratio came from
  the uncropped asset, so `h` was wrong and Sanity cut that ratio out of the crop around the
  hotspot (e.g. a landscape crop of a portrait photo rendered as a portrait slice). The
  source-width cap (3.6.1) now uses the cropped width too. Presets with `fit` still serve the
  whole image (crop and hotspot ignored) and keep the whole image's ratio.

### Upgrading
- Nothing to change. Cropped images may now render with a different (the intended) aspect ratio.

## 3.6.2

### Fixed
- Image preloads (`{% preload %}`, `{% staticPreload %}`) carry `fetchpriority="high"`. The `<img>`
  reuses the preload request, so its own `fetchpriority="high"` never applied and the hero preload
  ran at Low — behind lazy images near the viewport (a live shop on mobile: hero finished at ~4.5 s, Speed
  Index 3.9 s).

### Upgrading
- Nothing to change.

## 3.6.1

### Changed
- Sanity image `srcset` (`image`, `preload`, `imageSrcsetData`) stops at the source width: Sanity
  upscales on request, so preset widths above `asset.dimensions.width` are dropped and the source
  width is offered instead (same ratio and quality as the nearest dropped entry). Small uploads no
  longer download upscaled files. SVGs and images without dimensions keep every entry.

### Upgrading
- Nothing to change. Presets can now list large widths (e.g. up to 3000 for full-viewport heroes)
  without penalising small uploads. For `object-fit: cover` images, write `widths` as a media query
  (`'(max-aspect-ratio: 3/2) 150vh, 100vw'`), not `max()` — see `templates-and-assets.md` → Images.

## 3.6.0

### Added
- `features.newsletter: { captcha: false }` — newsletter form without hCaptcha (no widget, no
  site-wide hCaptcha CSP, privacy policy lists only register/recover); user forms keep it.
  `createNewsletterSubscribeHandler({ captcha: false })` skips the server check.
- Filters `sortByVintage` (newest vintage first, 0.75 l first, no vintage last) and
  `representativeVariant(productId)` (the variant that stands for a whole product: its first in
  `sortByVintage` order), also exported for `extensions` (e.g. `search.buildProductEntry`). Use
  `representativeVariant` instead of `findByProductId` where one card stands for a product —
  `findByProductId` returns whichever variant the query returned first (an old vintage, without a
  newer vintage's variant title).

### Changed
- `test-utils`: tests with side effects (real mails, Stripe test payments, orders / withdrawals /
  users written to the dataset) only run with `TEST_LIVE=1`; a plain `npm test` skips them.
  `orderNotifyTests({ getOrderId })` is optional and defaults to `TEST_ORDER_ID`. The webhook tests
  send no shop new-order mail.

### Fixed
- User URLs in `cms[locale]` (`loginUrl`, `registerUrl`, …) are `'#'` again when `users` is off
  (the check read the always-truthy `features.users` object).

### Upgrading
- Nothing to change (`newsletter: true` keeps the captcha). To drop it: set both flags above and
  add a per-IP `rateLimit` to the `newsletter-subscribe` wrapper. Code reading
  `coreConfig.features.newsletter` as a boolean must use `.enabled` (resolved shape is now
  `{ enabled, captcha }`).
- Customers with their own `sortByVintage` in `src/_config/filters.mts` can drop
  it and use core's (same behaviour); a customer filter of the same name still overrides core's.
- Integration tests: set `TEST_LIVE=1` for the full run (e.g. before a release). In
  `tests/integration/order-notify.test.ts` drop a "newest order" `getOrderId`
  and set `TEST_ORDER_ID` in `.env` to a test order with your own address instead.

## 3.5.4

### Fixed
- Sanity Presentation: the visual-editing overlay never connected ("Unable to connect to visual
  editing"). The esm.sh build of `@sanity/visual-editing@3.2.4` imports `@sanity/icons/<Icon>`
  subpaths that esm.sh returns 404 for. Core now bundles `@sanity/visual-editing` 6 itself; every
  build ships it at `/assets/visual-editing/` (JS + CSS), and preview renders load it from there.

### Upgrading
- Nothing to change. Studios should be on `sanity` v6 (overlay and Presentation tool talk over a
  versioned protocol; tested with 6.9.2).

## 3.5.3

Pairs with **core-back 4.3.0** (`features.shop.checkout` hides checkout-only shop settings).

### Changed
- Withdrawal form (`order-withdraw` pages, `orderWithdrawUrl`, the guaranteed "Vertrag widerrufen"
  menu link) only with `features.shop.checkout` — was `shop.enabled`. Without checkout nothing is
  bought online, so there is nothing to withdraw from. Shops with checkout are unchanged.
- `privacyPolicyModule` without checkout: the email section no longer names order confirmations /
  shipping updates, the account section drops "orders are kept for the statutory retention period"
  (new keys `privacyPolicy.email.textNoShop`, `privacyPolicy.account.textNoShop`; de, de informal, en).

### Upgrading
- Shop without checkout: the `/de/widerruf` page disappears — remove menu links to it. Customer
  translation overrides of `privacyPolicy.email.text` / `account.text` need the `textNoShop` variant.

## 3.5.2

### Fixed
- schema.org `sku` fallback was `productVariant-<uuid>` (51 chars, Google allows 1–50) — now the
  bare id, capped at 50.

### Changed
- Return policy also on each offer (`offers.hasMerchantReturnPolicy`): Google's Rich Results Test
  doesn't apply the Organization's policy to offers. It gets `refundType: FullRefund` (statutory
  withdrawal refunds the price).
- `Organization` gets `image` from `settings.defaultShareImage` (Google's local-business check).

## 3.5.1

### Changed
- schema.org category `ItemList`: item names include the variant label ("… 0,75 l · 2022"), like
  the variant in a `ProductGroup` — vintages / sizes of one wine no longer share a name.

## 3.5.0

### Added
- schema.org for Google merchant listings: `shippingDetails` per offer (one per delivery method,
  priced by checkout's shipping calculation, delivery time parsed from the method's text) and a
  shop-wide `hasMerchantReturnPolicy` on the `Organization` (14 days, by mail, fees from
  `returnShippingBorneBy`). Only with `features.shop.checkout`.
- Product brand falls back to `settings.siteTitle`, then `company.name` (fixes "no global
  identifier").
- Products with sibling variants are marked up as a `ProductGroup` (multi-page variants).
- `weight` on `ResolvedVariant` and `ResolvedBundleItem.variant`; `product.description` on
  `ResolvedVariant`.

### Changed
- No `priceValidUntil` on offers. Availability follows checkout (sold out / coming soon →
  `OutOfStock`; stock only with the stock feature). Variants without a price get no product markup.
- Category pages list plain `ListItem`s instead of `Product`s with offers.
- Checkout: weight rules moved into `resolveVariantWeight` / `resolveBundleWeight`
  (`netlify/lib/shipping.ts`), behaviour unchanged; shipping functions take a narrower
  `ShippingCartItem`.

### Upgrading
- Check per shop before release — the markup publishes them to Google: shipping methods (countries,
  rates), the delivery time on each delivery method (must contain the days as numbers, e.g.
  "2 – 5 Werktage" — otherwise Google ignores the shipping details), `company.name`, return
  address and `returnShippingBorneBy`.
- After going live: Rich Results Test on a product page, then "Validate fix" in Search Console.

## 3.4.1

### Fixed
- `privacyPolicyModule`: "recent searches" is listed under browser storage only when site search
  is configured (`extensions.search`); a site that stores nothing gets one sentence ("no cookies,
  no browser storage") instead of an empty list. The last list item always ends with a full stop.

## 3.4.0

### Added
- `config.redirects` (`{ from, to, status?, force? }[]`): extra Netlify redirects (e.g. old URLs
  after a relaunch), written into `_redirects` before the 404 catch-alls; default 301, not forced.
  Validated at build time.

## 3.3.0

### Added
- Shop new-order mail: button "Bestellung im Studio öffnen" linking to the order
  (`<SANITY_STUDIO_URL>/<defaultLocale>/intent/edit/id=…;type=order`, also in the plain-text part);
  omitted when `SANITY_STUDIO_URL` isn't set for the functions. Template prop `studioOrderUrl`.

## 3.2.1

### Fixed
- Shop new-order mail (`ShopOrderEmail`): no footer — it only repeated the shop's own company
  details.

## 3.2.0

Pairs with **core-back 4.2.0** (studio "message to customer"). Release core-front first: an older
frontend ignores the message (it's still stored on the history entry).

### Added
- `order-notify` / `sendOrderNotification`: optional `customerMessage` (plain text, max 2000 chars,
  `CUSTOMER_MESSAGE_MAX_LENGTH`) rendered below the intro text in `OrderEmail` and `SimpleEmail`
  (new `customerMessage` prop; `CustomerMessage` email component) and appended to the plain-text
  part. Custom email template overrides can read the new prop.
- **New-order mail to the shop inbox** (`sendShopOrderNotification`, template `ShopOrderEmail`):
  own wording in the shop's `defaultLocale`, customer contact (email, phone, language) up front,
  Reply-To = customer, no warranty image / withdrawal instructions. Webhook option
  `shopNotification` (default on; `false` off; `{ template }` override). `sendMail` takes `replyTo`.

### Changed
- The payment webhook no longer BCCs the shop on the customer's order confirmation — the shop gets
  the new-order mail above instead.

## 3.1.0

Pairs with **core-back 4.1.0** (`privacyPolicyModule`).

### Upgrading
- Privacy page: add `privacyPolicyModule` to the backend's page `modules` array, put it on the
  privacy page (after `pageHeader`), disable the old text; add an extra section per external
  service the shop embeds itself. Site CSS: lay out `.module--privacyPolicyModule` like the other
  legal modules. `EMAIL_PROVIDER` / `MAILGUN_USE_EU_REGION_URL` / `WC_CONSUMER_KEY` must be
  visible to the build.

### Added
- `privacyPolicyModule`: generated privacy policy (Art. 13 GDPR) — sections follow features and
  services; builder `shared/privacy-policy.ts`, filter `privacyPolicy`, strings `privacyPolicy.*`
  (de, de informal, en).
- `CoreConfig.services` (`emailProvider`, `mailgunEu`, `wcApi`) read from env at build time.

## 3.0.0

Pairs with **core-back 4.0.0** (`shippingMethod.packagingGroups`).

### Upgrading
- Wine packaging is configured as **packaging groups** (box types) instead of per-volume configs:
  enter `Weinverpackung` on every shipping method again (boxes by places + the bottle sizes that go
  in them, `perPlace` for sizes that share a place). Until then a method without groups prices wine
  by weight rates only. Release order for a live shop: core-back first (the old field is kept,
  hidden), enter the groups, then this frontend.
- Site CSS for `.shipping-info__table caption` may want to style the new
  `.shipping-info__table-note` (core: block, normal weight).
- `wc-api`: tax rates are per country and stable, as in WooCommerce — `tax_lines[].rate_id` is a
  fixed id per tax country + rate (was the position in the order, 1, 2, …), `rate_code` is
  `AT-20` (was `TAX-20`); `line_items[].taxes[].id` / `shipping_lines[].taxes[].id` refer to the
  `rate_id`. `tax_lines[].id` stays 1, 2, …. Tell the ERP (wineNET) before deploying.
- Optional: add the scheduled `order-meta-cleanup` function wrapper (see Added).

### Changed
- Packaging price: bottle sizes in one group share boxes, places summed and rounded up once
  (2 × 375 ml = 1 place; 4 × 750 + 4 × 375 → one 6-box). Unlisted sizes go into the next larger
  size's group (1 per place) instead of the weight fallback, which charged nothing when a method had
  no weight rates. Larger unlisted sizes make the method unavailable.
- Order snapshot `fulfillment.packagingLines[]`: `volumes[]` (the group's sizes) replaces `volume`.
- `shippingInfoModule`: one price table per group; caption lists the sizes, plus a note for sizes
  sharing a place (i18n `shippingInfo.packagingShared`).

### Added
- Filter `formatVolumeList`.
- Function `order-meta-cleanup` (`createOrderMetaCleanupHandler`, scheduled): deletes `orderMeta`
  not updated for 30 days (`ORDER_META_RETENTION_DAYS`) — abandoned checkouts and the pre-payment
  copies of paid orders. Customers add a wrapper with `config.schedule: '@daily'`.

### Fixed
- Function logs no longer contain recipient email addresses (`to` dropped from the order, withdrawal
  and auth mail log lines) or the wc-api status-update body (only its keys).

## 2.2.0 — 2026-10-13

### Changed
- Shipping VAT rate: the rate whose items have the largest **gross goods value** (sum of shop
  prices). Was: the rate contributing the most VAT, which favoured 20 % — e.g. 39.00 at 13 % vs
  37.00 at 20 % gave 20 %, now 13 %. Only new orders; stored orders keep their shipping VAT.
- wc-api: debug log per request with the query param *names*, `dp` and the user agent (to see
  what the ERP sends; credentials are never logged).

## 2.1.0 — 2026-10-13

Pairs with **core-back 3.1.0** (`shippingInfoModule.paymentInfo`).

### Upgrading
- "Versand & Zahlung" page: move the payment-methods text from the separate rich-text module into
  the shipping module's new "Zahlungsarten" field, then remove the rich-text module.
- Shipping method titles in `shippingInfoModule` are now **h3** (under a new h2 "Versand"); site CSS
  that styled them via `.shipping-info h2` must also target `h3`.

### Added
- `shippingInfoModule`: optional payment text (`paymentInfo`) rendered as an h2 "Zahlung" section;
  heading outline h2 Zahlung · h2 Versand > h3 per method · h2 Gesetzliche Gewährleistung
  (i18n `shippingInfo.paymentHeading` / `shippingHeading`).

### Fixed
- `shippingInfoModule`: the warranty section gets the baseline spacing (the graphic sat directly on
  the heading); more space below headings than between content blocks.
- wc-api: a shipping line lists its tax rate with `0.00` on free shipping (as WooCommerce does)
  instead of an empty `taxes` array.

## 2.0.1 — 2026-10-13

### Fixed
- wc-api: amounts now follow WooCommerce's rounding exactly (see `.claude/architecture/wc-api.md` → "Rounding"):
  - line-item `price` is the net unit price (unrounded number). It was the gross price, so wineNET
    added VAT twice (order total 112.02 instead of 100).
  - `tax_lines[].tax_total` no longer includes shipping tax (it is only in `shipping_tax_total`);
    with paid shipping the ERP counted it twice.
  - line taxes are rounded per line and add up to `tax_lines` / `total_tax`.

## 2.0.0 — 2026-10-12

First tagged release since 1.4.1. Pairs with **core-back 3.0.0**.

### Upgrading from 1.4.1
- Sender email/name moved from config to the Sanity settings.
- Auth: the `userPaths` param was removed.
- German checkout permalink default changed from `warenkorb` to `kasse` (set
  `permalinks.de.checkout` to keep the old URL).
- Order email legal needs core-back 3.0.0 and its content: withdrawal-instructions and
  shipping-info modules, a "Versand & Zahlung" page as `shopSettings.shippingInfoPage`, the
  required settings fields. See `.claude/workflows/go-live-checklist.md`.

### Added
- Legally complete order emails: §13a withdrawal, "Sie"/"Du" (`SHOP_FORMALITY`), order details,
  generated withdrawal instructions, warranty notice, shipping info; withdrawal link in mails.
- Legal modules: withdrawal policy, shipping info (methods serving the default country first),
  compact checkout warranty notice.
- Order thanks page: order summary and status-specific content.
- Newsletter subscription via dialog; hCaptcha (localized) on newsletter/user/withdrawal forms.
- Products: specifications, plain-text description, variant prices, price per liter, variant
  option sort order; vinofact quality-grade filter and certificate images.
- Product filter panel: opt-in modal dialog mode. Categories sorted by `sortOrder`.
- Menus and rich text: system-page links (withdrawal link guaranteed in menus).
- Gallery/lightbox; configurable minimum thumbnail count.
- Shared token-driven form system; CSS-mask cart icons; cart subtotal note.
- `llms.txt`; minimal head on noindex pages; `og:image:alt`.
- CLI: `-e` env file option, guarded `itsshops sanity delete`.

### Changed
- Payment `Permissions-Policy` scoped to the checkout route (disabled without checkout).

### Fixed
- wc-api: refund/status transitions (no "shipped" after refund, cancel or withdrawal).
- Netlify functions failing to load (lodash/merge subpath import).
- Page/post slug queries and URLs; preview loads the whole document set.
- Double submits of user, withdrawal and newsletter actions.
