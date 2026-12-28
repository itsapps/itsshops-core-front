import { slugify } from "../data/slugify"
import { escapeHTML } from "@portabletext/to-html"
import MarkdownIt from "markdown-it"
import { stegaClean } from "@sanity/client/stega"
import { compareVintage } from "../shared/vintage"
import type { CoreContext, TranslatorParams } from "../types";
import { imageUrl, imageSizeUrl, image, imageSrcsetData, vinofactImageUrl, vinofactSrcset } from "../image"
import { renderPortableText } from "../data/portableText"
import type { PortableTextOptions } from "../data/portableText"
import { buildPageDocSchema, buildWebSiteSchema, type SchemaShopData } from "../schema"
import { buildWithdrawalInstructions, missingWithdrawalData, type WithdrawalInstructionsInput } from "../shared/withdrawal-instructions"
import { buildPrivacyPolicy, missingPrivacyData, type PrivacyPolicyInput } from "../shared/privacy-policy"
import { ORDER_META_RETENTION_DAYS } from "../config/constants"
import { formatVolumeMl } from "../shared/format-volume"
import { intlLocale } from "../i18n/format-locale"
import { hasModuleTemplate } from "../config/templates"
import type { CmsLocaleData } from "../types/data"

function toIsoString(text: string) {
  return new Date(text).toISOString()
}

function map(arr: any, key: string) {
  if (!Array.isArray(arr)) return []
  return arr.map(item => item?.[key])
}

function hasDepth(url: string): boolean {
  return url.replace(/^\/|\/$/g, '').split('/').length > 1
}

function linkActiveState(itemUrl: string, pageUrl: string): string {
  if (itemUrl === pageUrl) return 'aria-current="page"'
  if (hasDepth(itemUrl) && pageUrl.startsWith(itemUrl)) return 'data-state="active"'
  return ''
}
/**
 * Format a price in cents to a locale-aware currency string.
 * Usage: {{ product.price | formatPrice('de', 'EUR') }}
 */
function formatPrice(cents: number, locale = 'de', currency = 'EUR', currencyLabel?: string): string {
  if (currencyLabel) {
    const number = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100)
    return `${number} ${currencyLabel}`
  }
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100)
}

/**
 * Format a volume stored in ml to a locale-aware display string using the configured unit.
 * Usage: {{ wine.volume | formatVolume }}
 */
export { formatVolumeMl }

/**
 * Format several volumes (ml) as a locale-aware list: "0,75l, 0,5l und 0,375l".
 * Usage: {{ [750, 375] | formatVolumeList }}
 */
export function formatVolumeList(mls: number[], unit: string, locale = 'de'): string {
  const parts = (mls ?? []).map(ml => formatVolumeMl(ml, unit, locale))
  return new Intl.ListFormat(locale, { type: 'conjunction' }).format(parts)
}

export function formatNumber(num: number, locale = 'de'): string {
  return `${new Intl.NumberFormat(locale).format(num || 0)}`
}

/**
 * Filter products (from cms[locale].products) by a category id.
 * Usage: {% set categoryProducts = cms[category.locale].products | filterByCategory(category._id) %}
 */
function filterByCategory(products: any[], categoryId: string): any[] {
  return (products ?? []).filter(p =>
    (p.categories ?? []).some((c: any) => c._id === categoryId)
  )
}

/**
 * Trim filterGroups to only values present in the given products.
 * Removes values not represented by any product, and removes empty groups.
 * Usage: {% set contextFilterGroups = filterGroups | filterGroupsForProducts(categoryProducts) %}
 */
function filterGroupsForProducts(filterGroups: any[], products: any[]): any[] {
  // Collect all values present across the given products per key
  const present = new Map<string, Set<string>>()
  for (const p of (products ?? [])) {
    const attrs: Record<string, string[]> = p.filterAttributes ?? {}
    for (const [key, values] of Object.entries(attrs)) {
      if (!present.has(key)) present.set(key, new Set())
      for (const v of values) present.get(key)!.add(v)
    }
  }

  return (filterGroups ?? [])
    .map((group: any) => {
      const presentValues = present.get(group.key)
      if (!presentValues?.size) return null
      const values = group.values.filter((v: any) => presentValues.has(v.value))
      if (!values.length) return null
      return { ...group, values }
    })
    .filter(Boolean)
}

/**
 * Resolve product refs to full product objects from cms data.
 * Accepts either [{_id, ...}] objects or plain string IDs.
 * Usage: {% set resolved = module.products | resolveProductRefs(cms[_locale].products) %}
 *        {% set linked   = cms[locale].products | resolveProductRefs(page.linkedProductIds) %}
 */
function resolveProductRefs(refs: any[], allProducts: any[]): any[] {
  const map = new Map((allProducts ?? []).map((p: any) => [p._id, p]))
  return (refs ?? []).map(r => map.get(typeof r === 'string' ? r : r._id)).filter(Boolean) as any[]
}

function findById(arr: any[], id: string): any {
  return (arr ?? []).find((item: any) => item._id === id) ?? null
}

function findByProductId(arr: any[], id: string): any {
  return (arr ?? []).find((item: any) => item.product?._id === id) ?? null
}

/**
 * Sort variants by vintage: newest year first, then "N.V.", then other text,
 * variants without a vintage last (`shared/vintage.ts` `compareVintage`);
 * 0.75 l bottles first within a vintage. Stable, so non-wine
 * variants keep their order.
 * Usage: {% set listProducts = cms[_locale].products | sortByVintage %}
 */
export function sortByVintage(variants: any[]): any[] {
  if (!Array.isArray(variants)) return variants
  return [...variants].sort((a, b) => {
    // Newest year first, then "N.V.", then other text, then no vintage
    const vintageOrder = compareVintage(a?.wine?.vintage, b?.wine?.vintage)
    if (vintageOrder !== 0) return vintageOrder
    return (a?.wine?.volume === 750 ? 0 : 1) - (b?.wine?.volume === 750 ? 0 : 1)
  })
}

/**
 * The variant that stands for a whole product (one card or search entry per
 * product): its newest vintage, 0.75 l first — the same one a `sortByVintage`
 * list shows first. `findByProductId` instead returns whichever variant the
 * query happened to return first.
 * Usage: {% set variant = cms[_locale].products | representativeVariant(productId) %}
 */
export function representativeVariant(variants: any[], productId: string): any {
  const own = (variants ?? []).filter((v: any) => v?.product?._id === productId)
  return sortByVintage(own)[0] ?? null
}

function formatDate(
  date: string,
  locale: string,
  style: Intl.DateTimeFormatOptions['dateStyle'] = 'medium',
): string {
  if (!date) return ''
  return new Intl.DateTimeFormat(locale, { dateStyle: style }).format(new Date(date))
}

/**
 * Format a date or date range in a locale-aware way.
 * With combine: true (default), a same-month range is collapsed: "15.-17. März 2026" / "March 15-17, 2026"
 * With combine: false, from and to are formatted fully: "15. März 2026 - 17. März 2026"
 * Usage: {{ event.from | formatDateRange(event.to) }}
 *        {{ event.from | formatDateRange(event.to, { combine: false }) }}
 */
function formatDateRange(
  from: string,
  locale: string,
  to?: string,
  { combine = true }: { combine?: boolean } = {},
): string {
  if (!from) return ''
  const fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' })
  const f = new Date(from + 'T00:00:00')
  if (!to || to === from) return fmt.format(f)
  const t = new Date(to + 'T00:00:00')
  if (combine) return fmt.formatRange(f, t)
  return `${fmt.format(f)} - ${fmt.format(t)}`
}

/** Take the first n items from an array. Usage: {% for x in arr | limit(5) %} */
function limit(arr: any[], n: number): any[] {
  return (arr ?? []).slice(0, n)
}

/** Truncate a string to n characters with an ellipsis.
 * Usage: {{ text | truncate(120) }} */
function truncate(text: string, n: number): string {
  if (!text || text.length <= n) return text ?? ''
  return text.slice(0, n).trimEnd() + '…'
}

/** International postal prefixes (ISO 3166-1 alpha-2 → prefix) */
const POSTAL_PREFIXES: Record<string, string> = {
  AT: 'A',  DE: 'D',  CH: 'CH', LI: 'FL', FR: 'F',
  IT: 'I',  HU: 'H',  SK: 'SK', CZ: 'CZ', SI: 'SLO',
  PL: 'PL', NL: 'NL', BE: 'B',  LU: 'L',  DK: 'DK',
  SE: 'S',  NO: 'N',  FI: 'FIN',
}

/** Prepend international postal prefix to a zip code when the country has one.
 * Usage: {{ address.zip | postalCode(address.country) }} → "A-7000" */
function postalCode(zip: string, country?: string): string {
  if (!zip) return ''
  const prefix = country ? POSTAL_PREFIXES[country.toUpperCase()] : undefined
  return prefix ? `${prefix}-${zip}` : zip
}

/** Format an ISO 3166-1 alpha-2 country code to a localized country name.
 * Usage: {{ address.country | countryName }} → "Österreich" / "Austria" */
function countryName(code: string, locale: string): string {
  if (!code) return ''
  try {
    return new Intl.DisplayNames([locale], { type: 'region' }).of(code) ?? code
  } catch {
    return code
  }
}

import { COUNTRY_CODES } from '../shared/countries'

/** All ISO 3166-1 alpha-2 country codes with localized names, sorted alphabetically.
 * Names come from `Intl.DisplayNames` (built-in, all browsers/Node 18+).
 * Usage: {% for c in 'de' | countryList %}<option value="{{ c.code }}">{{ c.name }}</option>{% endfor %} */
function countryList(locale: string): Array<{ code: string; name: string }> {
  let names: Intl.DisplayNames
  try {
    names = new Intl.DisplayNames([locale], { type: 'region' })
  } catch {
    names = new Intl.DisplayNames(['en'], { type: 'region' })
  }
  return COUNTRY_CODES
    .map(code => ({ code, name: names.of(code) ?? code }))
    .sort((a, b) => a.name.localeCompare(b.name, locale))
}

/**
 * Plain text → HTML paragraphs: escapes the text, blank lines separate <p>s, single newlines
 * become <br>. Safe for editor text — pipe through | safe in templates.
 */
export function paragraphs(text: string): string {
  if (!text) return ''
  return escapeHTML(text)
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${p.replace(/\r?\n/g, '<br>')}</p>`)
    .join('')
}

/**
 * Restricted Markdown for third-party free texts (VinoFact `cellarTexts[].text`,
 * `additionalTexts[].text`): raw HTML escaped; a single newline is a line break (`breaks`), as in
 * the plain texts. Headings are off (the template renders the text's headline at the right level),
 * images off (external hosts vs. CSP, no meaningful `alt`), indented code, fences and tables off
 * (a pasted indented text must not become `<pre>`). Links stay same-tab, without `target`/`rel`;
 * markdown-it rejects `javascript:`/`vbscript:`/`file:` URLs.
 */
const restrictedMarkdown = new MarkdownIt({ html: false, linkify: false, breaks: true, typographer: false })
  .disable(['heading', 'lheading', 'image', 'table', 'code', 'fence'])

/** Markdown source → restricted HTML (see `restrictedMarkdown`); `''` for anything but a non-blank string. Pipe through | safe. */
export function markdown(text: unknown): string {
  if (typeof text !== 'string' || !text.trim()) return ''
  return restrictedMarkdown.render(text)
}

/** Convert newlines to <br> — pipe result through | safe in templates */
function nl2br(text: string): string {
  if (!text) return ''
  return text.replace(/\r?\n/g, '<br>')
}

/** og:locale value: `language_TERRITORY` (`de_AT`); the bare locale when no region is set. */
export function ogLocale(locale: string, regions: Partial<Record<string, string>>): string {
  const region = regions[locale]
  return region ? `${locale}_${region}` : locale
}

export const createFilters = (ctx: CoreContext) => {
  const { eleventyConfig, config, translate } = ctx
  /** Intl tag for formatting (opt-in `SHOP_FORMAT_LOCALES`); never for translations or `lang`. */
  const fmt = (locale: string | undefined, page?: { lang?: string }) =>
    intlLocale(locale || page?.lang || config.defaultLocale, config.formatLocales)

  eleventyConfig.addFilter('ogLocale', (locale: string) => ogLocale(locale, config.localeRegions))

  eleventyConfig.addFilter('log', (value: any, label?: string) => {
    if (label) console.warn(`⚠️ [itsshops] ${label}`, value)
    else console.warn('⚠️ [itsshops]', value)
    return value
  })
  
  // translation
  eleventyConfig.addFilter('trans', function (key: string, params: TranslatorParams = {}) {
    return translate(key, params, this.page?.lang || config.defaultLocale)
  })

  eleventyConfig.addFilter("json", JSON.stringify);
  eleventyConfig.addFilter("slugify", slugify);
  eleventyConfig.addFilter("toIsoString", toIsoString);
  // eleventyConfig.addFilter("formatPrice", formatPrice);
  eleventyConfig.addFilter("formatPrice", function (price: number, locale: string | undefined) {
    return formatPrice(price, fmt(locale, this.page), config.units.price.currency, config.units.price.currencyLabel);
  });
  eleventyConfig.addFilter("formatVolume", function (ml: number) {
    return formatVolumeMl(ml, config.units.volume, fmt(undefined, this.page))
  });
  eleventyConfig.addFilter("formatVolumeList", function (mls: number[]) {
    return formatVolumeList(mls, config.units.volume, fmt(undefined, this.page))
  });
  eleventyConfig.addFilter("filterByCategory", filterByCategory);
  eleventyConfig.addFilter("filterGroupsForProducts", filterGroupsForProducts);
  eleventyConfig.addFilter("hasModule", (modules: any[], type: string) =>
    (modules ?? []).some((m: any) => m._type === type) as any
  );
  eleventyConfig.addFilter("hasModuleTemplate", (type: string) => hasModuleTemplate(type) as any);
  eleventyConfig.addFilter("resolveProductRefs", resolveProductRefs);
  eleventyConfig.addFilter("findById", findById);
  eleventyConfig.addFilter("findByProductId", findByProductId);
  eleventyConfig.addFilter("sortByVintage", sortByVintage);
  eleventyConfig.addFilter("representativeVariant", representativeVariant);
  eleventyConfig.addFilter("imageUrl", (image, width, height, format, fit, bg) =>
    imageUrl(ctx.imageBuilder, image, width, height, format, fit, bg)
  );
  eleventyConfig.addFilter("imageSizeUrl", (image, size, format) =>
    imageSizeUrl(ctx.imageBuilder, image, size, format)
  );
  eleventyConfig.addFilter("imageSrcsetData", ((image: any, size: any) =>
    imageSrcsetData(ctx.imageBuilder, image, size)
  ));
  eleventyConfig.addFilter("vinofactImageUrl", (url: string, width: number, height: number) =>
    vinofactImageUrl(url, width, height)
  );
  eleventyConfig.addFilter("vinofactSrcset", ((image: any, size: any) =>
    vinofactSrcset(image, size)
  ));
  eleventyConfig.addFilter("stegaClean", stegaClean);
  eleventyConfig.addFilter("focalPoint", ((image: any) => {
    const hx = image?.hotspot?.x ?? 0.5
    const hy = image?.hotspot?.y ?? 0.5
    const cl = image?.crop?.left   ?? 0
    const cr = image?.crop?.right  ?? 0
    const ct = image?.crop?.top    ?? 0
    const cb = image?.crop?.bottom ?? 0
    const x = (hx - cl) / (1 - cl - cr)
    const y = (hy - ct) / (1 - ct - cb)
    return { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) }
  }));
  eleventyConfig.addFilter('limit', limit)
  eleventyConfig.addFilter('formatDate', function (date: string, style?: Intl.DateTimeFormatOptions['dateStyle']) {
    return formatDate(date, fmt(undefined, this.page), style)
  })
  eleventyConfig.addFilter('formatNumber', function (num: number) {
    return formatNumber(num, fmt(undefined, this.page))
  })
  eleventyConfig.addFilter('sortBy', ((arr: any[], path: string, reverse?: boolean) => {
    if (!Array.isArray(arr)) return arr
    const get = (obj: any) => path.split('.').reduce((o, k) => o?.[k], obj) ?? ''
    return [...arr].sort((a, b) => {
      const va = get(a), vb = get(b)
      const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb))
      return reverse ? -cmp : cmp
    })
  }))
  eleventyConfig.addFilter('nl2br', nl2br)
  eleventyConfig.addFilter('paragraphs', paragraphs)
  eleventyConfig.addFilter('markdown', markdown)
  eleventyConfig.addFilter('postalCode', postalCode)
  eleventyConfig.addFilter('countryName', function (code: string) {
    return countryName(code, this.page?.lang || config.defaultLocale)
  })
  // Generated withdrawal instructions + model form (withdrawalPolicyModule). Same builder as the
  // order confirmation mail. Returns { instructions, missing } — instructions null when settings
  // are incomplete (the template shows an editor hint in preview only).
  eleventyConfig.addFilter('withdrawalInstructions', (function (this: any, localeData: CmsLocaleData) {
    const locale = this.page?.lang || config.defaultLocale
    const company = localeData?.settings?.company
    const shop = localeData?.shopSettings
    const input: WithdrawalInstructionsInput = {
      trader: {
        name: company?.name || localeData?.settings?.siteTitle,
        address: company?.address?.line1 ? company.address : shop?.billingAddress,
        phone: company?.phone,
        email: company?.email,
      },
      returnAddress: shop?.returnAddress,
      returnShippingBorneBy: shop?.returnShippingBorneBy ?? 'customer',
      periodStart: shop?.withdrawalPeriodStart ?? 'multipleGoods',
      exceptions: shop?.withdrawalExceptions ?? [],
      returnPolicyNote: shop?.returnPolicyNote,
      withdrawUrl: localeData?.orderWithdrawUrl && localeData.orderWithdrawUrl !== '#'
        ? `${config.baseUrl}${localeData.orderWithdrawUrl}`
        : '',
      countryName: (code) => countryName(code, locale),
    }
    return {
      // escapeValue: false — Nunjucks autoescapes the output; i18next escaping would double it.
      instructions: buildWithdrawalInstructions(input, (key, params) =>
        ctx.translate(`shared:${key}`, { ...params, interpolation: { escapeValue: false } } as any, locale)),
      missing: missingWithdrawalData(input),
    }
  }))
  // Generated privacy policy (privacyPolicyModule) from features, function-side services and
  // settings.company. Returns { policy, missing } — policy null when company data is incomplete.
  eleventyConfig.addFilter('privacyPolicy', (function (this: any, localeData: CmsLocaleData, module: any) {
    const locale = this.page?.lang || config.defaultLocale
    const company = localeData?.settings?.company
    const shop = config.features.shop
    const input: PrivacyPolicyInput = {
      company: {
        name: company?.name || localeData?.settings?.siteTitle,
        address: company?.address?.line1 ? company.address : localeData?.shopSettings?.billingAddress,
        email: company?.email,
      },
      features: {
        checkout: shop.enabled && shop.checkout,
        users: config.features.users.enabled,
        newsletter: config.features.newsletter.enabled,
        // Only bottle images load from i.vinofact.com; other vinofact data is fetched at build time.
        vinofact: shop.vinofact.enabled && !!shop.vinofact.fields?.includes('bottleImage'),
        ageGate: config.ageGate.enabled,
        themeSwitch: config.manifest.colorScheme === 'light dark',
        search: !!config.extensions.search,
      },
      gtm: !!localeData?.settings?.gtmId,
      gtmMarketing: !!localeData?.settings?.gtmId && !!localeData?.settings?.gtmMarketing,
      hasDelivery: (localeData?.shippingMethods ?? []).some((m) => m.methodType !== 'pickup'),
      hasWithdrawal: !!localeData?.orderWithdrawUrl && localeData.orderWithdrawUrl !== '#',
      services: config.services,
      captcha: !!config.captchaSiteKey,
      newsletterCaptcha: config.features.newsletter.captcha,
      orderMetaRetentionDays: ORDER_META_RETENTION_DAYS,
      dpoContact: module?.dpoContact,
      extraSections: module?.extraSections ?? [],
      countryName: (code) => countryName(code, locale),
      formatUpdated: (yearMonth) => new Intl.DateTimeFormat(fmt(locale), { month: 'long', year: 'numeric' })
        .format(new Date(`${yearMonth}-01T12:00:00Z`)),
    }
    return {
      // escapeValue: false — Nunjucks autoescapes the output; i18next escaping would double it.
      policy: buildPrivacyPolicy(input, (key, params) =>
        ctx.translate(key, { ...params, interpolation: { escapeValue: false } } as any, locale)),
      missing: missingPrivacyData(input),
    }
  }))
  eleventyConfig.addFilter('countryList', (function (this: any, locale?: string) {
    return countryList(locale || this.page?.lang || config.defaultLocale)
  }))
  const portableTextExtCtx = {
    imageBuilder: ctx.imageBuilder,
    imageSizes: ctx.imageSizes,
    image: (img: any, size: any, options?: any) => image(ctx.imageBuilder, img, size, options),
    imageUrl: (image: any, width?: number, height?: number, format?: any) => imageUrl(ctx.imageBuilder, image, width, height, format),
    escapeHTML,
    stegaClean: stegaClean as <T>(value: T) => T,
  }

  eleventyConfig.addFilter('portableText', function (blocks: any[], name?: string, options?: PortableTextOptions) {
    const locale = this.page?.lang || config.defaultLocale
    const urlMap: Record<string, string> = (this as any).ctx?.cms?.[locale]?.urlMap ?? {}
    const factory = config.extensions.portableTexts?.[name ?? 'default']
    const extra = factory?.(portableTextExtCtx)
    return renderPortableText(blocks, urlMap, extra as any, options)
  })
  eleventyConfig.addFilter('formatDateRange', function (from: string, to?: string, options?: { combine?: boolean }) {
    return formatDateRange(from, fmt(undefined, this.page), to, options)
  })
  eleventyConfig.addFilter('docById', function (id: string) {
    const locale = this.page?.lang || config.defaultLocale
    return (this as any).ctx?.cms?.[locale]?.docMap?.[id] ?? null
  })
  const schemaShopData = (cmsLocale: any): SchemaShopData => ({
    shopSettings:        cmsLocale?.shopSettings ?? null,
    shippingMethods:     cmsLocale?.shippingMethods ?? [],
    withdrawalPolicyUrl: cmsLocale?.withdrawalPolicyUrl ?? '#',
  })
  eleventyConfig.addFilter('pageSchema', function (pageDoc: any, settings: any) {
    const locale = this.page?.lang || config.defaultLocale
    const cmsLocale = (this as any).ctx?.cms?.[locale]
    const products = cmsLocale?.products ?? []
    return buildPageDocSchema(pageDoc, locale, settings, config, (img, w, h) => imageUrl(ctx.imageBuilder, img, w, h), products, schemaShopData(cmsLocale))
  })
  eleventyConfig.addFilter('webSiteSchema', function (settings: any) {
    const locale = this.page?.lang || config.defaultLocale
    return buildWebSiteSchema(settings, config, locale, schemaShopData((this as any).ctx?.cms?.[locale]), (img, w, h) => imageUrl(ctx.imageBuilder, img, w, h))
  })
  eleventyConfig.addFilter('map', map)
  eleventyConfig.addFilter('truncate', truncate)

  /** Resolves a Sanity document ID to its URL via urlMap.
   * Usage: {{ item._id | pageUrl }} */
  eleventyConfig.addFilter('pageUrl', function (id: string) {
    const locale = this.page?.lang || config.defaultLocale
    return (this as any).ctx?.cms?.[locale]?.urlMap?.[id] ?? '#'
  })

  /** Returns aria-current="page" or data-state="active" attribute string.
   * Usage: <a href="{{ item.url }}" {{ item.url | linkActiveState }}> */
  eleventyConfig.addFilter('linkActiveState', function (this: any, url: string) {
    return linkActiveState(url, this.page?.url ?? '')
  })
}
