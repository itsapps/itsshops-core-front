# Templates, CSS, images & client JS

For the Nunjucks **filters & shortcodes** available in templates, see
[filters-and-shortcodes.md](filters-and-shortcodes.md).

## Template system (`src/config/templates.ts`)

Core templates in `src/templates/` are added to the Nunjucks search path by `setupTemplates` /
`loadTemplates`. The search order is **customer `src/_includes` first, then core** — so a customer
file at the *same relative path* shadows the core template. That's the whole override mechanism:

```
# customer project
src/_includes/overridable/product/card.njk     # overrides core templates/overridable/product/card.njk
```

**Protected (build throws on conflict):**
- `core/` templates — a customer file at `src/_includes/core/<same path>` throws
  "not allowed to override the core template".
- `layouts/` — a customer file with the same layout name throws.
So `core/` and layouts are intentionally non-overridable; `overridable/`, and the top-level `pages/` /
`macros/` are the customer surface.

In debug mode, `setNunjucksEnvironmentOptions({ throwOnUndefined: true })` makes any undefined
template variable fail the build.

```
src/templates/
├── layouts/       # base Nunjucks layouts
├── pages/         # page templates: standard/ · preview/ · maintenance/
├── macros/        # reusable Nunjucks macros
├── core/          # NON-overridable core: components/ · head/ · modules/ · partials/
├── overridable/   # customer-overridable: category/ · gallery/ · modules/ · page/ · post/ · product/ · partials/
└── misc/          # utility templates (Netlify `_redirects` incl. `config.redirects`, `_headers`, sitemaps, robots…) — PROTECTED: build throws on override conflict
```

Rule of thumb: `core/`, `misc/`, and `layouts/` are internal/protected (see above); `overridable/`
and the top-level `pages/` / `macros/` are the customer surface. `pages/` is split by `buildMode`
(`standard` / `preview` / `maintenance`).

**Own header** (`overridable/header.njk`): write the frame (logo, order, wrappers, extra buttons) and
include core's parts from `overridable/partials/` instead of copying them: `menu-toggle.njk` (burger),
`main-menu-list.njk` (only the `<ul>`, every link type + submenus), `locale-switcher.njk`,
`theme-toggle.njk`, `cart-toggle.njk`. The `<nav id="site-nav">` around the list stays in the header,
because its position, label and start state (`inert`, overlay) differ per site. Options are `set`
before the include: `_menuIdPrefix` (needed when the list is rendered twice), `_localeSwitcherAll`.
Need other markup in one part? Override only that partial. No options for classes or icons (that is
CSS or a partial override). Contracts: `ui-contracts.md` → Menu, Submenus.

**Menu-rendering overrides** (customer `header.njk`/`footer.njk`/menu partials) branch on
`item.linkType` and must handle all four types. `system` (fixed core routes such as the withdrawal
form, see data-layer.md → "Menus & system links") renders like an internal link: `href="{{ item.url }}"`,
no `rel`, `{{ item.url | linkActiveState | safe }}` for `aria-current`. An override without that
branch silently omits the link, including the guaranteed Widerruf footer link. Don't hardcode that
link in footers; core adds it.

**Core-shipped static files:** `src/assets/legal/` → `dist/assets/legal/` (tsup `onSuccess`) →
passed through to `/assets/legal/` by `setupAssets` (shop sites only) (official legal graphics, also linked from the
order email). The warranty notice ships as lossless 256-colour PNGs in three widths
(`legal-guarantee-notice-<de|en>-{160,600,1200}.png`: 160 = checkout thumbnail, 600/1200 =
`srcset` of the full notice; the email uses the 1200 one) — deliberately not WebP / eleventy-img: no element of the official graphic may be altered
(colours, QR code), and lossless WebP is larger than the indexed PNG for this graphic. Legal modules/partials: `core/modules/withdrawalPolicyModule.njk`,
`core/modules/privacyPolicyModule.njk` (h2 per section, provider links; base CSS `.privacy-policy`),
`core/modules/shippingInfoModule.njk`, `core/components/partials/legal-guarantee-notice.njk` (full),
`core/components/partials/legal-guarantee-compact.njk` (checkout) —
see `commerce-and-netlify.md` → "Legal texts". `shippingInfoModule.njk` renders the heading outline
h2 Zahlung (`module.paymentInfo`, plain text → `paragraphs` filter; omitted when empty) · h2 Versand
(h3 per shipping method) · h2 Gesetzliche Gewährleistung — site CSS styles these h2/h3. Their CSS in `shop.css` (privacy policy: `base.css`) is a **structural baseline
only** (spacing, fact grid, table layout, max-widths): no fonts or line-height — typography and the
container (width, indent, alignment) come from each site's module CSS.

**System pages have no `pageDoc`** (withdrawal, login, checkout, 404, newsletter/user flows in
`pages/standard/`). Each sets `titleKey: staticPages.<name>.title` in its front matter (the same
key as its `<h1>`); `core/head/seo.njk` falls back to `titleKey | trans` for `<title>`, and
header overrides should do the same wherever they show `pageDoc.title`. A new system page must
set `titleKey` too, or it gets only the site name as its title.
These pages are also `noindex: true`, which gives them a **minimal head**: no canonical, hreflang,
og/twitter tags or WebSite/Organization JSON-LD (only the page's own flag counts, not site-wide
`doIndexPages`). Why: `decisions/noindex-pages-minimal-head.md`.

**Editor-hidden pages/posts** (Studio switch `noindex` on `page` / `post`, core-back; resolved as
`ResolvedPage.noindex` / `ResolvedPost.noindex`, always a boolean): for closed audiences reached
by a link (a guest folder, a mailing landing page). Robots `noindex,nofollow`, **no canonical,
hreflang or JSON-LD** from core, but **og:* / twitter:* stay** (the page is shared by link — a
system page's minimal head drops them). Left out of the sitemaps and `llms.txt`
(`data-layer.md`). No `robots.txt` `Disallow` (a crawler that can't fetch the page never sees its
noindex); menus stay the editor's choice. Custom schemas pushed via `getBundle "schemas"` still
render — a module that minds checks `pageDoc.noindex`. Not access protection.

**SEO head** (`core/head/seo.njk`, values from `pageDoc` = the CMS doc of the page):
- `<title>` = `seo.metaTitle` → doc `title` → `titleKey | trans`, then `" - " + settings.siteTitle`
  (omitted if equal to the site title). The suffix counts toward the ~60-char limit (core-back
  therefore recommends max. 45 characters for `seo.metaTitle`), so a meta
  title should only be set when it says something different from the page title — a copy of the
  title goes stale when the page is renamed. **`settings.siteTitle` must be the brand name**
  (e.g. "Muster Innenarchitektur"), never a keyword title: it is the suffix on every page, and also
  `og:site_name` and the WebSite JSON-LD `name`. Keyword titles belong in the home page's
  `seo.metaTitle`.
- meta description = `seo.metaDescription` → doc `description` → `settings.siteShortDescription`.
  Pages have no `description` field, so a page without a meta description gets the site-wide
  slogan (duplicate across pages; default-language text on other locales unless translated).
- share title/description = `seo.shareTitle`/`shareDescription` → the values above (the share
  title is the raw title **without** the site suffix — `og:site_name` carries the brand); share
  image = `seo.shareImage` → doc `image` → `settings.defaultShareImage`. Leave the share fields
  empty unless a page should read differently when shared than in search results.
- `og:locale` = locale + region via the `ogLocale` filter (`de_DE` / `en_GB`; override with
  `localeRegions`, [configuration.md](configuration.md)). `<html lang>`/`hreflang` stay bare —
  rule: [i18n.md](i18n.md) → "Language vs. region".

`npm run dev` runs `scripts/watch-templates.mjs` alongside tsup so template edits propagate to
linked consumers without a full rebuild.

## CSS / Tailwind (`src/config/css.ts`, `src/config/tailwind/`)

`cssConfig(ctx)` registers a hoisted `css` bundle and a `.css` Eleventy extension (skipped entirely
in preview). Compilation:
- **The global entry** — `config.css.cssPath` or the default `src/assets/css/global/global.css` — is
  run through PostCSS: `postcss-import-ext-glob` → `postcss-import` → `postcss-custom-media` →
  `postcss-nesting` → **tailwindcss** → autoprefixer. Everything else is skipped except…
- files under **`src/assets/css/bundle/`**, which pass through **as-is** (no PostCSS) — escape hatch
  for pre-built/third-party CSS.

### Token-driven Tailwind (`src/config/tailwind/`)
`getTailwindConfig(overrides)` (built to `dist/tailwind.js`) takes the customer's token arrays passed
via `config.css` — `colors`, `fontFamilies`, `textSizes`, `spacings`, `screens`, `viewport` — and
falls back to core's **design tokens** (`design-tokens/{colors,fonts,spacing,text-sizes}.ts`) per
group: a customer array **replaces** that group, it isn't merged. The
`css-utils/` helpers turn tokens into the Tailwind theme (`tokens-to-tailwind.ts`) and generate fluid
`clamp()` sizes (`clamp-generator.ts`). So a customer themes the shop by supplying token arrays in
`itsshops.config.mts` (the starter keeps them in `src/_config/{colors,fonts,text-sizes,…}.mts`),
not by rewriting CSS. The token → CSS-custom-property system also powers the shared form system and
CSS-mask cart icons.
**Gotcha — font family names:** the tailwind plugin writes `--font-<name>` by joining the stack
unquoted (`src/config/tailwind/tailwind.config.ts`). A name with a digit (`Source Sans 3`) is then
invalid CSS and the browser drops the whole stack (falls back to Times) — quote such names in the
config value itself: `"'Source Sans 3'"`.

What the directives emit (plugins in `tailwind.config.ts`):
- **`@tailwind components`** = one `:root {…}` block of raw tokens, `--color-*`, `--space-*`,
  `--size-*`, `--font-*` (registered via `addComponents`, hence "components"; no component
  classes). Customers map these to colour roles in their own variables.
- **`@tailwind utilities`** = Tailwind's classes for the classes found in `content` (themed by
  the same tokens) plus core's `flow-space-*` and `spot-color-*`.
- **`@tailwind base` is not used** and core ships no file for it: `preflight` is off (`reset.css`
  replaces it), so it would only add the empty `--tw-*` defaults that Tailwind's composite
  utilities need (`rotate-*`, `blur-*`, `ring-*`, `shadow-*`, `filter`). Without them such a class
  silently does nothing, so style those in CSS. Tailwind's content scan also picks up plain words
  (an SVG `<filter>` yields an unused `.filter` rule). Harmless.

Customer CSS entry: `src/assets/css/global/global.css` (or `config.css.cssPath`).
`config.css.minify`/`inline` control output.

**`src/_includes/css/global.css` is a generated build artifact — never edit it** (customers gitignore
it). After compiling the entry, `css.ts` *writes* the result there so `core/head/css.njk` can
`{% include "css/global.css" %}` it (inline `<style>` or the hoisted `css` bundle). It's overwritten
on every build; edit the entry and its imports (`src/assets/css/global/**`) instead. When grepping a
customer repo for CSS, exclude it — it's a compiled copy of everything.

**Finding unused customer CSS:** only files the entry reaches via `@import` / `@import-glob` are
compiled (a folder that no glob covers is dead as a whole). Utility classes (`wrapper`, `region`,
`flow`, …) are mostly consumed through Tailwind **`@apply`** in other CSS — e.g. `.static-page {
@apply region wrapper; }`, the class core's checkout/withdrawal/user templates render — so a search
of templates and scripts alone reports them as unused. Search `@apply`, core's `src/templates/` and
`src/**/*.ts` (HTML built in code) before deleting; `@apply` of a removed class fails the build.

### Importable core CSS files

Core ships ready-made stylesheets that customers `@import` into their `global.css` entry (resolved by
`postcss-import`). Source is `src/assets/css/*.css`, copied to `dist/*.css` by the tsup `onSuccess`
step; most are also exposed via `package.json` `exports`:

| File | Contains |
|---|---|
| `reset.css` | CSS reset / base normalize; makes `hidden` always win (`ui-contracts.md` → "Global rule") |
| `base.css` | every site: skip link, generated privacy-policy spacing |
| `carousel.css` | carousel module: pause/play button position |
| `theme.css` | light/dark mode (`colorScheme: 'light dark'`): theme switch icon swap, scrollbar colours (`ui-contracts.md` → "Theme switch") |
| `shop.css` | cart close/remove icon, `html.has-filter-panel-open`, the generated shop legal modules (`withdrawalPolicyModule`, `shippingInfoModule`, full warranty notice) |
| `utilities.css` | `flow`, `region`, `wrapper` (`--wrapper-max-width`, fallback 90rem) — import **unlayered** |
| `tailwind-components.css` / `tailwind-utilities.css` | the two `@tailwind` directives as files — `@import` them, never inline (below) |
| `form.css` | the shared token-driven form system |
| `checkout.css` | checkout UI (incl. the compact warranty notice before ordering) |
| `lightbox.css` | gallery lightbox |
| `product-filter-price.css` | product-list price-range filter |
| `search.css` | search UI |
| `age-gate.css` | age-gate overlay |
| `consent.css` | consent banner structure (hidden unless `html[data-consent-state]`, fixed at the bottom) |
| `click-to-load.css` | click-to-load box (aspect ratio, placeholder, iframe) |

Customers compose the ones they need, by **feature**: `base.css` always; `carousel.css` with the
carousel module; `theme.css` with light/dark mode; `shop.css` when the site renders the cart sidebar (`shop.checkout`),
`withdrawalPolicyModule`/`shippingInfoModule` or a `[data-filter-panel-modal]` panel;
`checkout.css` with checkout; `form.css` with shop/users/newsletter forms; `search.css` with search;
`age-gate.css` with the age gate; `consent.css` with `features.analytics` (without it the banner never hides); `click-to-load.css` where the `clickToLoad` macro is used; `lightbox.css` with the `{% gallery %}` shortcode. `core.css` was
split into `base`/`carousel`/`shop` in 4.0.0 (CHANGELOG → "Upgrading"). Import via the package path:

```css
/* src/assets/css/global/global.css (customer) — all @imports first */
@layer reset, core;
@import '@itsapps/itsshops-core-front/dist/reset.css' layer(reset);
@import '@itsapps/itsshops-core-front/dist/base.css' layer(core);
@import '@itsapps/itsshops-core-front/dist/form.css' layer(core);
@import '@itsapps/itsshops-core-front/dist/checkout.css' layer(core);
@import '@itsapps/itsshops-core-front/dist/utilities.css';
@import '@itsapps/itsshops-core-front/dist/tailwind-components.css';
@import 'global/variables.css';
@import-glob 'blocks/*.css';
@import '@itsapps/itsshops-core-front/dist/tailwind-utilities.css';
```

**Cascade layers** (every active customer since 2026-11-15; the starter's default): importing core files with `layer(reset)` /
`layer(core)` makes every unlayered customer rule beat core, whatever the order or specificity.
Verified 2026-11-10 through `css.ts`'s plugin chain incl. cssnano: the `@layer` order statement
stays first, relative imports inside a layered file inherit the layer, `@custom-media` from customer
CSS applies inside it. Rules: import each core file **once** (postcss-import deduplicates only
identical imports); import `utilities.css` **unlayered**; never `@apply` a class from a layered core
file — the generated rule lands inside that layer and silently loses to all unlayered CSS. Existing
customers on old tags import core unlayered (before their own CSS) — that still works.
Editor: VS Code's plain CSS validator doesn't know `@import … layer(…)` or `@import-glob` and
flags the CSS entry ("semi-colon expected") although the build is fine — a customer's
`.vscode/settings.json` maps `"files.associations": { "*.css": "tailwindcss" }` (Tailwind CSS
IntelliSense extension, `css.validate: false`); the starter's base frontend ships it.

What layers flip, so customer CSS must keep it in mind:
- **A bare customer rule beats core's state rules.** Core styles states with long selectors, e.g.
  `[data-checkout][data-checkout-state="loading"] .checkout__summary { opacity: 0.6 }`. Unlayered,
  `.checkout__summary { opacity: 1 }` now wins **always** and the loading dim is gone, silently.
  Don't set a property a core state uses (`opacity`, `display`, `pointer-events`, `visibility`,
  …) on the bare class: scope it to the state you mean, or restyle the state yourself.
- **A bare element or global customer rule beats core's class rules** — the most common flip,
  found in every 4.0 switch: `a { text-decoration: underline }` underlines core's `.skip-link`;
  `input, select { background-color }` beats the transparent `.form-field` inputs and the price
  slider; a global `:focus-visible { outline: … }` beats `.form-field … :focus { outline: none }`
  and `.checkout__changes:focus-visible`. Write link rules as `a:not([class])`; where core's value
  should stay, restore it in a scoped customer rule (`.form-field :is(input, textarea, select)
  { background-color: var(--field-bg, transparent) }`).
- **An own `border` on a field beats core's error border** (`form.css`, `[aria-invalid="true"]`).
  Set the look through the `--field-*` tokens on `.form`, never on the control: the error and focus
  states then keep working.
- **`[hidden]` always wins** (reset, `!important`): a static `hidden` in a customer template
  that the customer's own `display` rule used to override now hides the element for good. Let
  either the attribute or CSS decide, not both.
- **`!important` reverses:** an `!important` inside a layer beats an unlayered one (affects
  reset's reduced-motion rules and the `dialog`/`popover` `display: none`). Don't override core
  with `!important`. A plain rule already wins.

Checking a customer after a switch (or any core CSS change): `workflows/compare-customer-builds.md`
— a CSS rule diff can't show either flip above.

**All `@import`s before any other statement.** postcss-import inlines only `@import`s that precede
every other rule (an empty `@layer a, b;` may come first). An inline `@tailwind components;` in the
entry ends the import section: every `@import`/`@import-glob` after it is **dropped from the output**
with only a warning ("@import must precede all other statements"). Hence the two directive files.

**Colour roles:** core CSS uses `--color-bg`, `--color-text` (skip link, forms) and `--color-error`
(form errors), each with a fallback (`Canvas`, `CanvasText`, `#b3261e`). Customer palettes
(`css.colors`) *replace* core's default palette. `css.ts` warns once per compile —
`[itsshops] CSS uses colour roles that are never defined and have no fallback: …` — for every
`var(--color-x)` without fallback whose `--color-x:` is never declared (`src/config/css-color-check.ts`;
a renamed palette colour otherwise fails silently).

**The `dist/<name>.css` path is required — do NOT switch to the export subpath form.** Verified
(2026-10-02) against core's `postcss-import` v16.1.1: `postcss-import` does **not** honor the package
`exports` map; it resolves physically. There is no root-level `base.css` (only `dist/base.css`), so:
- `@import '@itsapps/itsshops-core-front/dist/base.css'` → **resolves** ✓
- `@import '@itsapps/itsshops-core-front/base.css'` (an export subpath) → **fails** ✗
  (`Failed to find …`)

So the `dist/` imports in `global.css` are correct for this Eleventy/PostCSS pipeline — `files`
includes `dist/`, and that's what makes them resolvable (independent of `exports`).

The CSS files have **no `exports` subpaths** — the 7 that existed (`./core.css`, …) were removed
2026-10-02 after confirming no project in the ecosystem imported them (all 7 customer frontends use
the `dist/` form; `postcss-import` ignores `exports` anyway). Always `@import` the `dist/<name>.css`
path. If you ever move a customer to a bundler that honors `exports`, you'd re-add subpaths then.

### Customer CSS structure

The convention for a customer's (and the starter's) `src/assets/css/`. Levels:

- `css/global/` — the **one stylesheet core compiles**: entry `global/global.css` → PostCSS
  (`src/config/css.ts`) → `_includes/css/global.css`. The name is the bundle's, not "global
  styles".
- `css/bundle/` — third-party CSS passed through as-is (`src/config/css.ts`).
- Anything else under `css/` is ignored.

Inside the stylesheet, the CUBE levels: `global/` (tokens, fonts, base styles), `utilities/`,
`blocks/` (+ `blocks/modules/`). Rules:

- **One file per BEM block, named like the block:** `.product-card` → `blocks/product-card.css`,
  `.product` → `blocks/product.css`.
- **A page module's CSS** in `blocks/modules/<moduleType>.css` (`.module--productList` + core's
  `.product-list` → `blocks/modules/productList.css`); rules shared by modules in
  `blocks/modules/_shared.css`.
- `global.css` globs both folders: `@import-glob 'blocks/*.css';` then
  `@import-glob 'blocks/modules/*.css';` — without the second line a file moved into `modules/`
  is dropped silently.
- No folder renames — the same paths in core docs, the starter and every customer.

Globs load alphabetically: after moving a rule into another file, diff the compiled CSS (only
reordered) and check computed styles (`workflows/compare-customer-builds.md`).

## Images (`src/image/`, `src/gallery/`)

`src/image/index.ts` exports the responsive-image toolkit (all re-exported from `src/index.ts`):
`image`, `preload`, `staticImage`, `staticPreload`, `preGenerateStaticImages`, `imageUrl`,
`imageSizeUrl`, `imageSizes`, `imageSrcsetData`, plus vinofact variants. Types `PictureSize` /
`PictureOptions`. `imageSizes` defaults merge with `config.imageSizes`.

- **`{% image img, size, options %}` renders a plain `<img srcset sizes>`, no `<picture>`** — the
  browser's preload scanner evaluates `sizes` on `<img srcset>` but not on `<source>`, and
  `<picture>` caused double downloads on mobile. One format per preset (`PictureSize.format`,
  default `webp`, via Sanity's URL API); no jpg fallback.
- **Core presets** (`imageSizes` in `src/image/index.ts`): `hero` 16:9, `content` 4:3, `carousel`
  3:2, `card` 3:2, `thumb` 1:1. Customer `imageSizes` are merged over them (override a key or add
  new ones). `PictureSize` = `{ sizes: [w, h | null][], widths, format?, quality?, fit? }` — `null`
  height keeps the natural aspect ratio (of the editor crop, if any; with `fit` the whole image, since `fit` ignores crop + hotspot — `sourceDimensions()`); fixed heights keep layouts stable.
  For very tall or wide images (bottle cut-outs, ~1:3.5) a `null` height is a trap: the width
  descriptor drives the request, so a 600 px-wide entry loads ~2000 px for a 300 px box. Give the
  preset the shown box (×2) with `fit: 'max'` instead — the whole image fits into it (e.g.
  `card`/`product`/`cart`/`shelf` presets).
- **Input type:** the image functions take `SanityImageInput` (`src/types/data.ts`) — a
  `ResolvedImage` or a raw query image whose asset has `_id` instead of `_ref` (dereferenced
  `asset->{ _id, … }`, e.g. portable-text image blocks passed straight to `image()` in a
  `portableTexts` extension). Never read `asset._ref` alone in image code.
- **`srcset` stops at the source width:** Sanity upscales on request, so widths above
  `asset.dimensions.width` (minus the crop) are dropped and the source width is offered instead (same ratio and quality
  as the nearest dropped entry). SVGs and images without dimensions keep every entry. A preset's large
  widths only pay off with a large enough upload. The limit uses the full asset width, so an image
  with an editor crop (`rect=`) can still be upscaled. With a box fit (`max`/`clip`) and a fixed
  height the tighter side decides: a tall image (bottle shot) in a wider box is height-bound, so
  its entries are kept up to the source height (`capToSource` in `src/image/index.ts`).
- **`widths` (the `sizes` attribute) must describe the rendered box, not the container.** A
  full-viewport `object-fit: cover` image is height-driven on portrait screens: for 3:2 images use
  `'(max-aspect-ratio: 3/2) 150vh, 100vw'`, not `100vw` (phones would pick a file ~2.5× too small).
  **Don't use `max()`/`min()` in `sizes`** — WebKit on phones treated `max(100vw, 150vh)` as `100vw`
  (Chromium was fine); a media query is equivalent and works in both. Lighthouse's "properly size
  images" ignores `object-fit: cover`, so it over-reports waste on such images.
- **LCP:** `fetchpriority: 'high'` on the image, and/or `{% preload img, size %}` with the **same
  preset** — it builds the identical srcset, so the browser reuses the preloaded file (a mismatched
  URL/format downloads twice). The preload `<link>` itself carries `fetchpriority="high"`: the
  `<img>` reuses the preload request, so the img's own priority never applies, and an unprioritised
  image preload runs at Low — on a live shop it finished after seven lazy carousel images (Speed Index
  3.9 s on mobile).
- **Module wrapper:** `core/partials/modules.njk` puts each module in `div.module.module--<type>`. A
  module that renders only whitespace gets no wrapper, so `.module + .module` spacing and
  `:first-child` see visible modules only. A type without a template logs "No template found".
- **Above the fold in modules:** module templates rendered through `core/partials/modules.njk` see
  `_isFirstModule` and `_moduleIndex` (0-based, position in the CMS list, empty modules included). A module whose first images can be the LCP (a
  product/category grid right below a page header) loads them `loading: "eager"` (and the very
  first `fetchpriority: "high"`) only while `_moduleIndex` is small — `image` defaults to `lazy`,
  and a lazy LCP image waits for layout (on a live shop ~1.5 s "resource load delay").
- `{% staticImage %}` is for local files (eleventy-img writes them to disk); `imageUrl` filter for
  plain URLs (og:image, JSON-LD, CSS/JS). Catalog: [filters-and-shortcodes.md](filters-and-shortcodes.md).

`src/gallery/render.ts` renders gallery markup; the interactive lightbox is `src/scripts/lightbox.ts`
+ `src/scripts/gallery.ts`.

Two Embla scripts, lazy-loaded by `src/scripts/index.ts` only when their hook is on the page:
`[data-carousel]` (`carousel.ts`: content carousels — autoplay, fade, loop, pause button) and
`[data-gallery]` (`gallery.ts`: a main carousel synced with an optional thumbs strip inside the same
`[data-gallery]` ancestor — they needn't be siblings). The partials emit unstyled `.embla` /
`.embla-thumbs` markup; layout CSS lives in the customer project (e.g.
`src/assets/css/global/blocks/embla-gallery.css`).

The embla gallery partials `overridable/gallery/main.njk` + `thumbs.njk` are driven by `_gallery*`
template variables set by the including template (`_galleryImages`, `_galleryImage`,
`_galleryImageSize`, `_galleryThumbSize`, …; each partial's header lists them). Thumbs render only
from `_galleryThumbsMin` images up (default 2; set 1 to show a thumb for a single image).
`overridable/gallery/controls.njk` (optional, `_galleryLabel` for its name) adds previous/next buttons
and position dots, for a gallery without thumbs, e.g. in a product card: override the card's
`product_card_media` block with a `[data-gallery]` wrapper that holds the image link (around
`main.njk`) and, **outside the link**, the controls.
A link **around** the gallery needs `draggable="false"`: otherwise Firefox drags the link and the
images don't move (links inside the slides, `_gallerySlideHref`, don't need it).

## Client-side JS (`src/scripts/`, `src/config/js.ts`)

`setupJs` registers a `.ts` Eleventy extension that **esbuild-bundles the deferred entry** to
`dist/assets/scripts/` (ESM, `es2020`, code-splitting, `config.js.minify`). The entry is the
customer's `src/assets/scripts/index.ts` **if it exists**, else core's default (shipped as
`dist/scripts/index.ts` via a tsup `onSuccess` copy). Any change under `src/assets/scripts/` triggers
a full rebuild from that entry. Skipped in preview. So a customer can **override the whole client
bundle** by providing its own `assets/scripts/index.ts` (typically re-exporting/extending core's).

**Shipped as TypeScript source:** `src/scripts`, `src/shared` and `src/types` are copied to `dist/`
as `.ts` (tsup `onSuccess`), and a customer's `tsc` (`moduleResolution: NodeNext`) checks them
through `import '@itsapps/itsshops-core-front/scripts'`. So in those three folders every relative
import carries a **`.js` extension** (`'./menu.js'`, `'../types/data.js'`; `/index.js` for a
folder) — esbuild, tsup and vitest map it to the `.ts` file — and they import nothing outside the
three folders: `types/data.ts` holds what the scripts need (e.g. `SearchImageData`, re-exported from
`config.ts`), so the copied `config.ts`/`context.ts` stay unreachable from the scripts.
A customer frontend usually doesn't install `typescript` (`npx tsc` then prints "This is not the
tsc command you are looking for") — typecheck it with core-front's compiler,
`<core-front>/node_modules/.bin/tsc --noEmit -p .`, or `npx -p typescript tsc --noEmit -p .`.

The browser modules in `src/scripts/`, grouped by feature:

- **cart**: `cart-store.ts`, `cart-ui.ts`, `cart-prices.ts` (the build's price map →
  display prices), `cart-rows.ts` (keyed row updates + focus on remove; drawer and checkout),
  `variant-select.ts`
- **checkout**: `checkout*.ts` (api, changes, coupon, express, form, shipping, stripe, summary)
- **users**: `user-*.ts` (login, register, recover, reset, confirm, withdraw), `user-store.ts`
- **newsletter**: `newsletter-*.ts`
- **browse**: `product-filter.ts`, `search.ts`, `carousel.ts`, `menu.ts`, `submenu.ts`, `gallery.ts`,
  `lightbox.ts`, `theme-toggle.ts`
- **order thanks** (flow in [commerce-and-netlify.md](commerce-and-netlify.md)): `order-thanks.ts`,
  `order-snapshot.ts` (sessionStorage summary), `order-status.ts` (order-number lookup),
  `pending-payment.ts` (cart cleanup marker)
- **misc**: `age-gate.ts`, `captcha.ts`, `order-withdraw.ts`, `inert-lock.ts`
- **shared rendering**: `template-utils.ts` (clone `<template>`, fill `data-slot`s),
  `price.ts` (`createPriceFormatter` — the one cents → string formatter for cart, checkout, search),
  `cart-item-render.ts` (`fillCartItem`), `order-totals.ts` (`renderTotals` / `renderSubtotal`).

**Cart lines & totals** are client-rendered from `<template>`s whose markup comes from
`macros/cart.njk`: `cartItem({ editable, stockNote })` (editable = qty −/+ and remove; read-only =
quantity as text) and `totalsRow()` (a `<dt>/<dd>` pair inside `<dl class="checkout-totals">`).
Import them `with context` — `trans` needs `page.lang`, otherwise labels fall back to the default
locale; `cartItem`'s image also carries `width`/`height` from `imageSizes.cart.sizes[0]` (global
data). Cart sidebar (`cart-item-template`) and checkout (`checkout-item-template`,
`checkout-totals-row-template`) share them; don't add another hand-written copy. Values are filled
via `textContent` only (coupon codes, titles are user/editor input). `fillCartItem(el, item,
formatPrice, image?, currentUnitPrice?)` — the 5th argument (drawer only) below `item.price`
un-hides `[data-cart-price-regular]` (`<s>`, slot `regular-price` = regular line total) and the
sr-only `[data-cart-price-now]` and fills `price` with the current line total; otherwise both stay
hidden. It is safe on a reused row: drawer and checkout keep their rows across renders
(`cart-rows.ts` `syncRows`), so button handlers read fresh state, never a captured item.

**Product filter panel** (`product-filter.ts`): `[data-toggle-products-filter]` toggles `is-open` on
`[data-filter-panel]` and syncs `aria-expanded` — by default a plain inline disclosure. Adding `data-filter-panel-modal` opts the panel into a **modal dialog** for layouts where
it's a full-screen overlay (e.g. on small screens only): while open it gets `role="dialog"`
`aria-modal`, `aria-labelledby` from `data-filter-panel-labelledby`, the rest of the page is inerted
(`lockInertOutside([panel], { deep: true })`), `html.has-filter-panel-open` locks scroll (`shop.css`),
Escape / any `[data-filter-panel-close]` closes it and focus returns to the toggle. It closes itself
(without moving focus) on resize once the toggle is no longer rendered — so a customer that shows the
panel as an inline sidebar on desktop must **hide the toggle** at that breakpoint. Modal is opt-in so
the inline-disclosure customers are unaffected. Opening/closing animation is customer CSS.

`inert-lock.ts` — `lockInertOutside(keep)` inerts only `<body>`'s other children (fine for overlays
mounted at the top level: menu, cart). Pass `{ deep: true }` when the kept element lives deep inside
the page (e.g. inside `<main>`) so the siblings of each ancestor are inerted too.

The deferred entry `src/scripts/index.ts` runs eagerly on every page and **lazy-loads** feature
modules on demand, guarded by DOM markers (e.g. `if (document.querySelector('[data-checkout]'))
import('./checkout')…`). A new feature module must be wired in here (with its `data-*` guard) to ship.

## Adding a CSS / JS asset to core — what to update

The build wiring is split across `tsup.config.ts` (entries + `onSuccess` copies) and
`src/config/{css,js}.ts` (runtime). When adding an asset, touch **all** the listed places or it won't
ship.

### A new importable CSS file
1. Create `src/assets/css/<name>.css`.
2. Add a `copySync('src/assets/css/<name>.css', 'dist/<name>.css', …)` line to `tsup.config.ts`
   `onSuccess` (that copy is what publishes it — the CSS is **not** otherwise bundled).
3. **No `package.json` `exports` entry** — CSS has no export subpaths (postcss-import ignores
   `exports`; see the CSS section above).
4. Customers `@import '@itsapps/itsshops-core-front/dist/<name>.css'` and you add it to the
   **Importable core CSS files** table above.

### A new deferred (browser) script
1. Add `src/scripts/<name>.ts` exporting an `init…()`.
2. Wire it into `src/scripts/index.ts` with a `data-*` DOM guard + lazy `import('./<name>.js')`
   (relative imports with `.js`, see above).
3. That's it for shipping — `onSuccess` copies `src/scripts` → `dist/scripts` (the fallback default
   entry), and esbuild bundles the entry on the customer build. No tsup entry / no `exports` needed.
4. If it needs styles, add a CSS file per above.

### A new inline (head) script — in core
Inline scripts run in `<head>` before paint (e.g. no-FOUC theme, age gate) and must satisfy the
strict CSP via per-file sha256 hashes (see [csp-and-headers.md](csp-and-headers.md)).
1. Add `src/scripts/inline/<name>.ts`.
2. Add it to the esbuild `entryPoints` array in `tsup.config.ts` `onSuccess` (builds an IIFE to
   `dist/templates/scripts/inline/<name>.js`).
3. Include it in `src/templates/core/head/js-inline.njk` as its **own** `<script>` tag
   (`<script>{% include "scripts/inline/<name>.js" %}</script>`) — never concatenate inline scripts
   into one tag, that breaks the hashes. Add a conditional if it should only load sometimes.
4. The hash is picked up automatically by `getInlineScriptHashes` (it reads
   `dist/templates/scripts/inline/`). No CSP edit needed.

### Inline scripts in a customer project
Core auto-includes only `theme.js` / `age-gate.js` / `consent.js`. A customer can **override** those or add new
inline scripts, but mind the two-directory split (see csp-and-headers.md):
- The **hash** is read from `src/assets/scripts/inline/<name>.js`.
- The **`{% include %}`** resolves from `src/_includes/scripts/inline/<name>.js` (or, for a brand-new
  script, whatever head override you add) — a *different* directory.
So place the **same built `.js`** in both locations, or the CSP hash won't match the served script and
the browser blocks it. A new (non-theme/age-gate) inline script also needs its own `<script>…include…`
in a head-template override, since `js-inline.njk` only emits the two core ones. (No current itsshops
customer uses custom inline scripts — this path works but is lightly trodden; verify the hash matches.)

(For a new **Netlify function**, see the checklist in
[commerce-and-netlify.md](commerce-and-netlify.md) — functions *do* need a tsup `entry` **and** a
`package.json` `exports` subpath.)

`src/scripts/inline/` (`age-gate.ts`, `theme.ts`, `consent.ts`) are built as **separate tsup entries** and inlined
into `<head>` by the head template to run before paint (no-FOUC theme + `theme-color` meta sync, age gate, consent/GTM — `ui-contracts.md` → "Consent banner"; it bundles `scripts/consent-store.ts`, so read per-site values from `<html data-*>`, never template them in) — not part of the
deferred bundle. `src/shared/` holds code shared between client scripts and Netlify functions
(`validation.ts`, `*-api.ts` typed API clients).

## Static assets (`src/config/assets.ts`)

`setupAssets` passthrough-copies (skipped in preview): `src/assets/fonts/` → `/assets/fonts/`,
`src/assets/images/static/*` → `/assets/images/`, and `src/assets/images/favicon/*` → `/`.

**Presentation overlay (visual editing):** core's `dist/assets/visual-editing/` → `/assets/visual-editing/`
on every normal build. `src/preview/visual-editing.ts` (`enableVisualEditing` from
`@sanity/visual-editing` 6, a devDependency) is bundled with esbuild in tsup `onSuccess` into one self-contained JS
file (React, styled-components, `@sanity/ui`) plus the `@sanity/ui` CSS it imports. Preview renders load
both through `core/partials/visual-editing.njk`. The preview function's HTML loads them from the deployed site.
**No CDN:** the esm.sh build (`@sanity/visual-editing@3.2.4?bundle`) broke on 404s for `@sanity/icons/<Icon>`
subpaths (Firefox reports them as CORS / MIME errors) → "Unable to connect to visual editing" (fixed in 3.5.4).
Keep `@sanity/visual-editing` on the same major as the studios' `sanity`.

**Font preload:** every `.woff2` under the customer's `src/assets/fonts/preload/` (recursive) becomes
the global `preloadFonts` (`src/config/plugins.ts`) → `<link rel="preload">` in the head. No config —
put only the fonts needed above the fold there.

## Template API (filters, shortcodes, schema.org)

`createFilters(ctx)` / `createShortcodes(ctx)` register the Nunjucks template API — including the
image shortcodes/filters that wrap `src/image/`, and `src/schema/` schema.org output. Full catalog:
[filters-and-shortcodes.md](filters-and-shortcodes.md).

### Product pricing

`ResolvedVariant.price` is the **regular** price — the cart (`addToCartButton`'s `data-price`),
checkout and the order use it; checkout applies discounts live. What a product **shows** is
`ResolvedVariant.pricing` (`ResolvedPricing`, `src/types/data.ts`; built by
`applyBuildPriceDiscounts` — `data-layer.md` → "Price discounts"), always set:

```ts
pricing: {
  current: number          // price − saving; = price without a discount
  discounts: { title; amount; percent | null; validTo | null }[]  // applied, per unit, apply order
  saving: number           // Σ amount (0 = no discount)
  percent: number | null   // only for a single percent discount (its value)
  validTo: string | null   // earliest end day (YYYY-MM-DD) of the applied ones
  hints: { title; minQuantity | null; minSubtotal | null; percent | null; amount | null }[]
}
```

Macros (`macros/product.njk`) — **overrides never print price values themselves**, they call
`productPricing` or its parts (no doubled or lost parts after a core change):

| Macro | Output |
|---|---|
| `productPricing(product, class="product__price", perLiter=true, hints=true, bundleTotal=true)` | `productPrice` → `productBundleItemsTotal` → `productDiscountHints`, in that order. Part classes derive from the block of `class` (`product-card__price` → `product-card__bundle-total`, `product-card__discount-hints`). Core card: `hints=false`; core page: defaults |
| `productPrice(product, class, perLiter)` | `<div class>`; with `pricing.saving > 0`: `<s class="{class}-regular">` (sr-only "Statt: ") regular price, `{class}-amount` (sr-only "Jetzt: ") current price, `{class}-per-liter`, `{class}-discount` (`productDiscountLabel`) — in this order; without: amount + per-litre only (as before). Per-litre from `pricing.current`. No price → nothing |
| `productDiscountLabel(product)` | "Adventaktion −10 %": titles + the single percent, else the saving as amount ("−€2,00" — fixed or a stack) |
| `productDiscountHints(product, class="product__discount-hints")` | `<ul>` "Ab 6 Flaschen: Kistenrabatt −10 %" (wine: "Flaschen", else "Stück") / "Ab €100,00 Bestellwert: …". Static text, no live region. Product page only |
| `productBadges(product, class="product__badges", statuses=['comingSoon','soldOut','unavailable'])` | `<ul>` of text badges: `{class}-item--discount` "Aktion" while `pricing.saving > 0`, `{class}-item--{status}` if the status is in `statuses`. Nothing → no `<ul>`. With checkout core passes `statuses=[]` (the actions already print `productStatus`) |

Translations: `product.price.regular|now|percentOff|amountOff`, `product.badges.discount`,
`product.discountHint.minQuantity|minQuantityWine|minSubtotal` (`product.price.was` is gone, 7.0.0).
The price filter (`data-filter-price`, the range in `partials/product-filters.njk`) and schema.org
use `pricing.current`. Core ships **no look** for the new parts (struck price, discount name,
badges, hints) — the starter has a default. The cart drawer shows a struck regular line total +
the current one from `/cart-prices.json` (display only; `CartItem.price` and checkout stay
regular, the saving appears as a checkout totals row — ADR `cart-shows-build-prices.md`). Why no
compare-at price: ADR `no-compare-at-price.md`.

### Bundle: sum of single prices

`ResolvedVariant.bundleItemsTotal` (`bundleItemsTotal()` in `src/data/resolve/variants.ts`): a
bundle's items at their single prices (variant's, else product's) × quantity, set only when more
than the bundle's price (null for a missing/unpriced item). Rendered by the macro
`productBundleItemsTotal(product, class)` ("Statt €X bei Einzelkauf – Sie sparen €Y": keys
`product.bundleItemsTotal` + `product.bundleSaving`, Y = `bundleItemsTotal − pricing.current`)
as its own muted line under the price — **not** in `productPrice` and not struck through: the
bundle never cost this, so a "was" price would announce a reduction it isn't. With a price
discount on the bundle both show: the struck regular price and this line (saving against the
current price). Core calls it via `productPricing` on the product page and in the card's
`product_card_price` block; a full `product/container.njk` override must add the call. Updates
with the next build (item price changes included). Why: ADR `bundle-items-total-not-compare-at.md`.

### Product free shipping in templates

A variant with the derived `grantsFreeShipping` (an unconditional automatic shipping discount
matches it — `data-layer.md`, core-front `commerce-and-netlify.md` → "Product free shipping"): the product page's tax line (`core/components/product/container.njk`) reads
`product.taxFreeShippingInfoText` ("Inkl. MwSt. / Versandkostenfrei") instead of
`product.taxShippingInfoText` — a full `product/container.njk` override must switch the same line.
Cards get the macro `productFreeShipping(product, class)` (`macros/product.njk`, plain text inside
the card's `__variant-info`) in the `product_card_price` block, gated on `features.shop.checkout` at the call
site; a card override that replaces that block must add it. The "Versand & Zahlung" module adds
one sentence when `cms[locale].hasFreeShippingProducts` (any active flagged variant). All of this
changes only with a build; checkout reads the flag live.

### schema.org (JSON-LD, `src/schema/`)

`core/head/schemas.njk` emits, on every non-noindex page, `WebSite` + `Organization` (only when
`company.name` is set) via `webSiteSchema`, and the page's own schema via `pageSchema` (an
editor-hidden page — `pageDoc.noindex` — gets neither):

| Page | Output |
|---|---|
| Product (variant) without sibling pages | `Product` + one `Offer` + `BreadcrumbList` |
| Product with sibling variants (vintages, sizes) | Google's multi-page `ProductGroup` (`productGroupID` = product `_id`, no group `url`): this page's variant in full (`name` = title + label, `sku` or `_id`, `inProductGroupWithID`), siblings as URL-only `Product` stubs; `variesBy` size only when volumes differ |
| Product with price 0 / unset | breadcrumb only — a `Product` without offers is an invalid item for Google |
| Product in a shop without checkout (`features.shop.checkout: false`) | breadcrumb only — no `Offer`: nothing can be bought on the site and the page needn't show a price, so an offer would claim data the page doesn't show |
| Category | `ItemList` of plain `ListItem`s (`name` = title + label; no `Product` — product markup belongs on product pages) |
| Page / post | `WebPage` / `BlogPosting` |

The organisation's `@type` is `config.schemaOrg.organizationType` (default `Organization`), its `@id`
always `<baseUrl>#organization`. `orgRef()` puts the type on every reference too — one `@id` must not
carry two types.

**Own nodes** (customer modules): build a plain object, render it with the exported
`jsonLdScript(node)` (strips stega, escapes `<` so CMS text can't end the script) and push it to the
`schemas` bundle with `| safe`. Refer to the organisation by `{ "@id": "<baseUrl>#organization" }`; core
emits that node only with `company.name`.

Product `image` = `seo.shareImage` → variant `image` (which already falls back to the product
image) → none. No VinoFact bottle-image fallback (removed in 5.2.0) — a variant without any Sanity
image gets no `image`; editors import the bottle shot into the variant in the Studio.

Merchant-listing data (`src/schema/shipping.ts`; shipping and return policy only with
`features.shop.checkout`):
- **brand:** first manufacturer, else `settings.siteTitle`, else `company.name` (brand instead of
  GTIN).
- **price** = `pricing.current` (after the automatic price discounts); `priceValidUntil` only
  with a dated applied discount (`pricing.validTo`, `YYYY-MM-DD`) — never invented. Shipping
  rates pass the discount (`variant.price − pricing.current`) so an `afterDiscount` free-shipping
  threshold matches checkout.
- **availability** mirrors checkout (`cart-validator.ts`): non-active → `OutOfStock`; stock counts
  only with `features.shop.stock`.
- **`shippingDetails`** on in-stock offers: one `OfferShippingDetails` per delivery method with
  countries — the cost of this item alone, priced by **checkout's** `resolveShippingMethods`
  (packaging groups / weight rates / free-shipping threshold, so markup = checkout), all the
  method's countries, and `deliveryTime.transitTime` parsed from the method's delivery-time text
  (numbers: "2 – 5 Werktage"; unparseable → omitted, and Google ignores the entry). Weight: the
  variant's or product's `weight`, wines estimated from the volume (`resolveVariantWeight` /
  `resolveBundleWeight` in `netlify/lib/shipping.ts`, shared with checkout). Rates without
  `maxWeight` aren't published. A variant with the derived `grantsFreeShipping` publishes rate 0
  for every method (read in `schema/shipping.ts`, not passed through the cart item), as checkout
  charges.
- **`hasMerchantReturnPolicy`** on the `Organization` **and on each offer** (Google's Rich Results
  Test doesn't apply the Organization's policy to offers — checked live 2026-10-19): 14 days
  by mail to the union of the delivery methods' countries, `returnPolicyCountry` = return address
  (else company) country, fees from `returnShippingBorneBy` (`customer` →
  `ReturnFeesCustomerResponsibility`, `merchant` → `FreeReturn`), link = withdrawal-policy page, `refundType` `FullRefund`.
  Statutory exceptions aren't expressible. Without `company.name` there's no policy at all.
- **`sku`:** own SKU, else the variant id without `productVariant-` (Google allows 1–50 chars).
  `Organization.image` = `settings.defaultShareImage`.
- Not generated: reviews/ratings (none exist; the Search Console warning is harmless), `validFrom`,
  `handlingTime` (unknown — the delivery-time text is the total, published as `transitTime`;
  optional warning).
- Verify with Google's Rich Results Test on a product page (go-live checklist). Why it's shaped this
  way: ADR `schema-org-merchant-listings.md`.
