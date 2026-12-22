import type { ClientConfig } from '@sanity/client'
import type { Locale, PermalinkTranslations } from './localization.js'
import type { ResolveContext } from './context.js'
import type { EleventyConfig } from './eleventy.js'
import type { TranslatorFunction } from './t9n.js'
import { type ImageUrlBuilder } from '@sanity/image-url'
import type { VinofactField } from './vinofact.js'
import type { PortableTextHtmlComponents } from '@portabletext/to-html'
import type { CmsData, SearchEntry, SearchImageData } from './data.js'
import type { PictureSize, PictureOptions } from '../image/index.js'
import type { EmailProvider } from '../shared/email-provider.js'
import type { ResolvedVariant, SanityImageInput } from './data.js'

export type PortableTextExtensionContext = {
  imageBuilder: ImageUrlBuilder
  imageSizes: Record<string, PictureSize>
  image: (img: SanityImageInput | null | undefined, size: PictureSize, options?: PictureOptions) => string
  imageUrl: (image: SanityImageInput | null | undefined, width?: number, height?: number, format?: 'webp' | 'jpg') => string
  escapeHTML: (str: string) => string
  stegaClean: <T>(value: T) => T
}

// ─── Env vars ─────────────────────────────────────────────────────────────────

export type EnvVars = {
  // Sanity
  SANITY_PROJECT_ID:  string | undefined
  SANITY_DATASET:     string | undefined
  SANITY_TOKEN:       string | undefined
  SANITY_STUDIO_URL:  string | undefined

  // Deployment
  URL: string | undefined  // Netlify: production URL

  // Build flags
  MAINTENANCE:    string | undefined  // 'true' | 'false'
  DO_INDEX_PAGES: string | undefined  // 'true' | 'false'
  MAX_PRODUCTS:   string | undefined
  MINIFY:         string | undefined  // 'true' | 'false'
  MINIFY_HTML:    string | undefined  // 'true' | 'false'
  INLINE_CSS:     string | undefined  // 'true' | 'false'

  // Local serve
  SERVE_LIVE_RELOAD:  string | undefined  // 'true' | 'false'
  SERVE_PORT:         string | undefined
  SERVE_REFETCH_DATA: string | undefined  // 'true' | 'false'

  // Preview
  IS_PREVIEW:          string | undefined  // 'true' | 'false'
  PREVIEW_PERSPECTIVE: string | undefined  // 'drafts' | 'published' | version stack 'agent-…,drafts'
  PREVIEW_TYPE:        string | undefined  // document type, e.g. 'page' | 'post'
  PREVIEW_ID:          string | undefined
  PREVIEW_LOCALE:      string | undefined

  // Developer / site meta
  PUBLIC_DEVELOPER_NAME:    string | undefined
  PUBLIC_DEVELOPER_WEBSITE: string | undefined
  DEVELOPER_EMAIL:          string | undefined
  SUPPORT_EMAIL:            string | undefined

  // Shop locale behaviour (build + functions)
  SHOP_FORMALITY: string | undefined  // 'formal' | 'informal' — German form of address (default: 'formal')
  SHOP_TIMEZONE:  string | undefined  // IANA name for mails + discount periods (default: 'Europe/Vienna')
  SHOP_FORMAT_LOCALES: string | undefined  // opt-in Intl tags per locale, e.g. 'de:de-AT,en:en-GB' (default: bare locale)

  // Email — provider selection
  EMAIL_PROVIDER: string | undefined  // 'resend' | 'brevo' | 'mailgun' (default: 'resend')

  // Email — Mailgun
  MAILGUN_API_KEY:          string | undefined
  MAILGUN_DOMAIN:           string | undefined
  MAILGUN_USE_EU_REGION_URL: string | undefined  // 'true' | 'false'

  // Email — Resend
  RESEND_API_KEY: string | undefined

  // Email — Brevo
  BREVO_API_KEY: string | undefined

  // Vinofact
  VINOFACT_API_URL:      string | undefined
  VINOFACT_API_TOKEN:    string | undefined
  VINOFACT_PROFILE_SLUG: string | undefined

  // Stripe
  STRIPE_PUBLISHABLE_API_KEY: string | undefined
  STRIPE_SECRET_API_KEY:      string | undefined  // server-side only
  STRIPE_ENDPOINT_SECRET:     string | undefined  // webhook secret, server-side only

  // Captcha
  CAPTCHA_SITE_KEY:   string | undefined
  CAPTCHA_SECRET_KEY: string | undefined  // server-side only

  // Supabase (users feature)
  SUPABASE_URL:                string | undefined
  SUPABASE_SECRET_KEY:         string | undefined  // server-side only
  SUPABASE_EMAIL_HOOKS_SECRET: string | undefined  // server-side only
  SUPABASE_KEEP_ALIVE_URL:     string | undefined  // public storage URL to ping; keeps free tier active

  // Netlify functions
  SERVER_FUNCTIONS_ALLOWED_ORIGINS: string | undefined
  SERVER_FUNCTIONS_SECRET:          string | undefined  // server-side only
}

export type EnvVarName = keyof EnvVars

declare global {
  namespace NodeJS {
    interface ProcessEnv extends EnvVars {}
  }
}

// ─── Vinofact ────────────────────────────────────────────────────────────────

export type VinofactConfig = {
  enabled: boolean
  /**
   * Additional fields to request from the Vinofact wines query.
   * Base fields (id, slug, title) are always fetched.
   *
   * @example
   * fields: ['color', 'alcohol', 'year', 'varietals', 'awards']
   */
  fields?: VinofactField[]
  /**
   * Resolved from env only (`VINOFACT_API_TOKEN` + `VINOFACT_PROFILE_SLUG`, optional
   * `VINOFACT_API_URL` = origin override) — not part of the customer input.
   */
  integration?: {
    endpoint?: string
    accessToken: string
    profileSlug: string
  }
}

/** Customer input for `features.shop.vinofact` — the integration always comes from env. */
export type VinofactInput = Omit<VinofactConfig, 'integration'>

// ─── Features ────────────────────────────────────────────────────────────────

import type { UserRegistrationField } from './user.js'

/** Fully resolved internal feature config — all fields guaranteed present. */
export type Features = {
  shop: {
    enabled: boolean
    checkout: boolean    // frontend-only: Stripe checkout flow
    manufacturer: boolean
    stock: boolean
    category: boolean
    coupons: boolean
    checkoutAgeConfirmation: boolean
    /** Derived (shop on + `extensions.search` set) — not part of the customer input. Gates `search.json`. */
    search: boolean
    vinofact: VinofactConfig
  }
  blog: boolean
  users: {
    enabled: boolean
    registrationFields: UserRegistrationField[]
  }
  newsletter: {
    enabled: boolean
    /** Newsletter form shows the hCaptcha widget (needs `captchaSiteKey`). */
    captcha: boolean
  }
  /** Consent banner + GTM after consent + click tracking (needs `settings.gtmId`). */
  analytics: boolean
}

/** Customer-facing input — omitting shop = shop disabled, omitting sub-flags = default off */
export type ItsshopsFeatures = {
  shop?: {
    checkout?: boolean
    manufacturer?: boolean
    stock?: boolean
    category?: boolean
    coupons?: boolean
    checkoutAgeConfirmation?: boolean
    vinofact?: VinofactInput
  }
  blog?: boolean
  users?: boolean | {
    registrationFields?: UserRegistrationField[]
  }
  /**
   * `true` or an object enables the newsletter. `captcha: false` drops hCaptcha from the newsletter
   * form only (user forms keep it) — then also pass `captcha: false` to
   * `createNewsletterSubscribeHandler` and rate-limit that function in its wrapper.
   */
  newsletter?: boolean | {
    /** Default `true`. */
    captcha?: boolean
  }
  /**
   * Measuring use and advertising: consent banner, Google Tag Manager after consent (container ID
   * in `settings.gtmId`), click tracking, privacy-policy sections. Import `consent.css`. Set the
   * same flag in core-back (it shows the settings fields). `ui-contracts.md` → "Consent banner".
   */
  analytics?: boolean
}

// ─── Sanity ───────────────────────────────────────────────────────────────────

export type SanityClientConfig = Omit<ClientConfig, 'apiVersion'> & { studioUrl?: string }

// ─── Headers / CSP ────────────────────────────────────────────────────────────

export type CspDirectives = Partial<{
  'script-src':  string[]
  'connect-src': string[]
  'frame-src':   string[]
  'img-src':     string[]
  'media-src':   string[]
  'style-src':   string[]
}>

/** All directives present — used in CoreConfig after normalization */
export type ResolvedCspDirectives = {
  'script-src':  string[]
  'connect-src': string[]
  'frame-src':   string[]
  'img-src':     string[]
  'media-src':   string[]
  'style-src':   string[]
}

export type HeadersConfig = {
  /** Extra CSP sources added to every route */
  extra?:  CspDirectives
  /** Additional custom routes with their own extra CSP sources */
  routes?: Array<{ path: string; extra: CspDirectives }>
}

// ─── Redirects ────────────────────────────────────────────────────────────────

/**
 * A Netlify redirect rule, written into `_redirects` before core's 404 catch-alls
 * (e.g. old URLs after a relaunch). Netlify syntax applies: `*` in `from` ↔ `:splat` in `to`,
 * `:placeholder` segments.
 */
export type Redirect = {
  /** Path on this site, starting with `/` (not `/` itself — core owns the language redirect). */
  from: string
  /** Target path (`/…`) or absolute URL (`https://…`). */
  to: string
  /** Default 301 (permanent). */
  status?: 301 | 302 | 307 | 308
  /**
   * Redirect even when a page exists at `from` (Netlify `!`). Default false — an existing page
   * wins, which is what old relaunch URLs want.
   */
  force?: boolean
}

export type ResolvedRedirect = Required<Redirect>

// ─── CSS / JS ─────────────────────────────────────────────────────────────────

export type Css = {
  cssPath?: string
  minify?: boolean
  inline?: boolean
  viewport?: { min: number; max: number }
  screens?: Record<string, string>
  colors?: any[]
  fontFamilies?: any[]
  textSizes?: any[]
  spacings?: any[]
}

export type Js = {
  minify?: boolean
}

// ─── Search ───────────────────────────────────────────────────────────────────

// Lives in data.ts (the shipped client scripts read it there without pulling in config.ts).
export type { SearchImageData } from './data.js'

export type SearchBuildContext = {
  /** Build a Sanity CDN URL for a resolved image. Returns empty string when image is absent. */
  imageUrl: (image: SanityImageInput | null | undefined, width?: number) => string
  /**
   * Build srcset/src data for a responsive image using a named size from the customer's imageSizes config.
   * Returns null when image is absent or the size name is not found.
   * Store the result in the search entry and use it in the JS renderer to build an <img> tag.
   */
  imageSrcset: (image: SanityImageInput | null | undefined, sizeName: string) => SearchImageData | null
  /** The customer's configured image sizes — use to check what's available. */
  imageSizes: Record<string, PictureSize>
  /** Format a volume in ml using the configured unit (ml, cl, l). */
  formatVolume: (ml: number, locale: string) => string
}

export type SearchConfig = {
  /**
   * Fields MiniSearch will index for full-text search.
   * Default: ['title']
   */
  searchFields?: string[]
  /**
   * Build one search entry per variant. Return null to exclude the variant.
   * Mutually exclusive with buildProductEntry.
   */
  buildEntry?: (variant: ResolvedVariant, locale: string, ctx: SearchBuildContext) => SearchEntry | null
  /**
   * Build one search entry per product (all variants grouped).
   * Return null to exclude the product.
   * Mutually exclusive with buildEntry.
   */
  buildProductEntry?: (variants: ResolvedVariant[], locale: string, ctx: SearchBuildContext) => SearchEntry | null
}

// ─── Extensions ───────────────────────────────────────────────────────────────

export type Extensions = {
  /** Search index configuration. When set, generates a per-locale search-{locale}.json file. */
  search?: SearchConfig
  /** Custom document type queries — results merged into cms global data */
  queries?: Record<string, string>
  /** Extra GROQ projection fields on core document/object types */
  fields?: Record<string, string>
  /** Custom module type projections per document type (page, post, ...).
   *  String value replaces the core projection entirely.
   *  Object with `extraFields` appends to the core projection. */
  modules?: Record<string, Record<string, string | { extraFields: string }>>
  /** Named portable text extension sets. Use 'default' for the unnamed filter call.
   *  Usage in templates: {{ content | portableText | safe }}  or  {{ content | portableText('rich') | safe }} */
  portableTexts?: Record<string, (ctx: PortableTextExtensionContext) => Partial<PortableTextHtmlComponents>>
  /**
   * Resolve hooks — called per locale after core resolution.
   * Return fields to merge into the final output.
   *
   * @example
   * resolve: {
   *   variant(raw, { resolveString }) {
   *     return { isLimited: raw.isLimited ?? false, label: resolveString(raw.label) }
   *   }
   * }
   */
  /** Resolved hooks type — use this when typing the resolve extension object. */
  /**
   * Per-locale resolution of raw extension query results.
   * Called once per locale with the raw Sanity data from `queries`.
   * Return resolved data to merge into cms[locale] — same keys as queries.
   */
  resolveData?: (rawData: Record<string, any[]>, ctx: ResolveContext) => Record<string, unknown>
  /**
   * Called once after all raw Sanity data has been fetched, before per-locale resolution.
   * Use for debugging — set a breakpoint here to inspect raw query results.
   */
  onRawDataFetched?: (raw: Record<string, any>) => void
  /**
   * Called once after all CMS data has been built and resolved.
   * Use for debugging — set a breakpoint here to inspect the full cms object.
   *
   * @example
   * onCmsBuilt(cms) { console.log(cms) }
   */
  onCmsBuilt?: (cms: CmsData) => void
  resolve?: {
    variant?:  (raw: any, ctx: ResolveContext) => Record<string, unknown>
    product?:  (raw: any, ctx: ResolveContext) => Record<string, unknown>
    category?: (raw: any, ctx: ResolveContext) => Record<string, unknown>
    page?:     (raw: any, ctx: ResolveContext) => Record<string, unknown>
    post?:     (raw: any, ctx: ResolveContext) => Record<string, unknown>
    menuItem?: (raw: any, ctx: ResolveContext) => Record<string, unknown>
    /** Called for every module after core resolution. Return fields to merge in. */
    module?:   (module: any, ctx: ResolveContext) => Record<string, unknown>
    /** Called after core company resolution. Return fields to merge into company. */
    company?:  (raw: any, ctx: ResolveContext) => Record<string, unknown>
  }
}

export type ResolveHooks = NonNullable<Extensions['resolve']>

// ─── Customer config ──────────────────────────────────────────────────────────
//
// What customers pass to the plugin. Fields that have standard env var equivalents
// are optional here — the core reads the env var and the customer value wins if set.
//
// Standard env vars read by core (customer override field):
//   URL                        → baseUrl
//   MAINTENANCE                → buildMode = 'maintenance'
//   IS_PREVIEW                 → buildMode = 'preview'
//   DO_INDEX_PAGES             → doIndexPages
//   MAX_PRODUCTS               → maxProducts
//   MINIFY                     → css.minify / js.minify  (default: true)
//   INLINE_CSS                 → css.inline
//   ITSSHOPS_DEBUG             → debug.enabled
//   SERVE_PORT                 → serve.port
//   SERVE_LIVE_RELOAD          → serve.liveReload
//   SERVE_REFETCH_DATA         → serve.refetchData
//   PREVIEW_TYPE               → preview.documentType
//   PREVIEW_ID                 → preview.documentId
//   PREVIEW_LOCALE             → preview.locale
//   SANITY_PROJECT_ID          → sanity.projectId
//   SANITY_DATASET             → sanity.dataset
//   SANITY_TOKEN               → sanity.token
//   SANITY_STUDIO_URL          → sanity.studioUrl (from ClientConfig)
//   STRIPE_PUBLISHABLE_API_KEY → stripe.publishableApiKey
//   CAPTCHA_SITE_KEY           → captchaSiteKey
//   SUPPORT_EMAIL              → supportEmail
//   SHOP_FORMALITY             → formality (env only — the functions read it too)
//   SHOP_FORMAT_LOCALES        → formatLocales (env only — the functions read it too)
//   SHOP_TIMEZONE              → shopTimeZone (env only — the functions read it too; set it for
//                                builds and functions when the shop isn't in Europe/Vienna)

export type Config = {
  // required — project-specific, no env var equivalent
  locales?: Locale[]
  defaultLocale?: Locale
  /** Region per locale (ISO 3166-1 alpha-2), used where a region is required (og:locale).
   *  Default `{ de: 'DE', en: 'GB' }`. */
  localeRegions?: Partial<Record<Locale, string>>

  // sanity — projectId/dataset/token can come from env vars
  sanity?: SanityClientConfig

  // features — project-specific
  features?: ItsshopsFeatures

  // i18n
  permalinks?: Partial<Record<Locale, PermalinkTranslations>>
  translations?: Record<string, any>

  // headers / CSP
  headers?: HeadersConfig

  /** Extra Netlify redirects (old URLs after a relaunch, short links). */
  redirects?: Redirect[]

  /** schema.org JSON-LD that core emits. */
  schemaOrg?: {
    /**
     * `@type` of the site's organisation (`<baseUrl>#organization`), everywhere core refers to it.
     * `Organization` (default) or a subtype, e.g. `Winery`, `Restaurant`, `LocalBusiness`.
     */
    organizationType?: string
  }

  // data extensions
  extensions?: Extensions

  menu?: {
    /**
     * Menu levels, top level included — same meaning as core-back's `schemaSettings.menus.maxDepth`.
     * 1 (default) = flat menus, no children fetched; 2 = top level + submenu links.
     */
    maxDepth?: number
  }

  units?: {
    /** Unit appended to wine volume in variant labels and wine details. Defaults to 'ml'. */
    volume?: string
    price?: {
      /** ISO 4217 currency code. Defaults to 'EUR'. */
      currency?: string
      /**
       * Custom label appended after the number instead of the Intl currency symbol.
       * E.g. 'Eur' → "50,50 Eur". When omitted, uses Intl.NumberFormat currency formatting.
       */
      currencyLabel?: string
    }
  }

  // override env vars if needed
  baseUrl?: string
  doIndexPages?: boolean
  maxProducts?: number
  debug?: {
    enabled?: boolean
  }
  serve?: {
    port?: number
    liveReload?: boolean
    /** Re-fetch CMS data from Sanity on every rebuild. Defaults to true. */
    refetchData?: boolean
  }
  preview?: {
    documentType?: string
    documentId?: string
    locale?: Locale
  }
  css?: Css
  js?: Js

  // project-specific, no env var equivalent
  /**
   * Additional image size presets merged with core defaults.
   * Customer-defined presets extend (and can override) the built-in ones.
   *
   * @example
   * imageSizes: {
   *   splitModule: { sizes: [[800, 1200], [400, 600]], widths: '(min-width: 50rem) 50vw, 100vw' }
   * }
   */
  imageSizes?: Record<string, PictureSize>
  imagePlaceholders?: Record<string, string>
  manifest?: {
    /** Page background (light): the light `theme-color` meta tag + the web app manifest's `background_color`. */
    themeBgColor?: string
    /** Brand colour: the web app manifest's `theme_color`. */
    themeColor?: string
    /** Page background in dark mode: the dark `theme-color` meta tag (`colorScheme` 'dark' or
     *  'light dark'). Default: `themeColor`. */
    themeBgColorDark?: string
    colorScheme?: 'light' | 'dark' | 'light dark'
  }
  developer?: {
    name?: string
    website?: string
  }

  // override env vars if needed
  stripe?: {
    publishableApiKey?: string
  }
  captchaSiteKey?: string
  supportEmail?: string

  /**
   * Age gate — opt-in overlay shown on first visit that requires the visitor
   * to confirm they are at least `minAge` years old before entering the site.
   * UX gate only; legal enforcement happens at delivery.
   */
  ageGate?: {
    enabled?: boolean
    /** Minimum age required to enter. Default: 16. */
    minAge?: number
  }

  /**
   * Click tracking into GTM's `dataLayer` — active only once GTM has loaded, i.e. after consent
   * (`settings.gtmId`, `ui-contracts.md` → "Consent banner"). Each rule pushes
   * `{ event, link_url, link_text, link_location, ...params }` when a click lands inside an element
   * matching `selector` (the first matching rule wins; an element's own `data-track="<event>"`
   * wins over every rule). Core's defaults come first: `tel:` links → `phone_click`, `mailto:`
   * links → `email_click`.
   */
  tracking?: {
    rules?: TrackingRule[]
    /** Values for `link_location` (defaults `header`, `footer`, `content`). */
    locations?: Partial<TrackingLocations>
  }
}

export type TrackingRule = {
  /** CSS selector, matched with `closest()` from the clicked element. */
  selector: string
  /** `dataLayer` event name. */
  event: string
  /** Extra fixed parameters. */
  params?: Record<string, string | number | boolean>
}

export type TrackingLocations = { header: string; footer: string; content: string }

// ─── Core config ──────────────────────────────────────────────────────────────
//
// Fully resolved internal config — built by reading env vars and merging customer
// config on top. All fields are guaranteed present after resolution.

export type CoreConfig = {
  buildMode: 'preview' | 'maintenance' | 'normal'
  sanity: SanityClientConfig & { projectId: string; dataset: string; studioUrl: string | undefined }
  locales: Locale[]
  defaultLocale: Locale
  /** Region per locale (og:locale), from `localeRegions` (see `resolveLocaleRegions`) */
  localeRegions: Record<Locale, string>
  features: Features
  permalinks: Partial<Record<Locale, PermalinkTranslations>>
  resolvedPermalinks: Record<Locale, Required<PermalinkTranslations>>
  userPaths: Record<Locale, import('./localization.js').UserPaths>
  translations: Record<string, any>
  /** German form of address, from `SHOP_FORMALITY` (see `i18n/formality.ts`) */
  formality: import('../i18n/formality.js').Formality
  /** Opt-in Intl tag per locale for formatting, from `SHOP_FORMAT_LOCALES` (see `i18n/format-locale.ts`) */
  formatLocales: Partial<Record<Locale, string>>
  /** Shop IANA time zone, from `SHOP_TIMEZONE` (default `Europe/Vienna`) — discount periods are whole days in it */
  shopTimeZone: string
  headers: {
    extra:  ResolvedCspDirectives
    routes: Array<{ path: string; extra: ResolvedCspDirectives }>
  }
  redirects: ResolvedRedirect[]
  schemaOrg: { organizationType: string }
  extensions: Extensions
  menu: { maxDepth: number }
  units: { volume: string; price: { currency: string; currencyLabel?: string } }
  baseUrl: string
  hostname: string
  doIndexPages: boolean
  maxProducts: number
  debug: {
    enabled: boolean
  }
  serve: {
    port: number
    liveReload: boolean
    refetchData: boolean
  }
  preview: {
    enabled: boolean
    documentType: string | undefined
    documentId: string | undefined
    locale: Locale | undefined
  }
  css: Css
  js: Js
  imagePlaceholders: Record<string, string>
  manifest: {
    themeBgColor: string
    themeColor: string
    themeBgColorDark: string
    colorScheme: 'light' | 'dark' | 'light dark'
  }
  developer: {
    name: string | undefined
    website: string | undefined
  }
  stripe: {
    publishableApiKey: string | undefined
  }
  captchaSiteKey: string | undefined
  supportEmail: string | undefined
  /** Function-side services, from env at build time (privacy policy). Flags only, no secrets. */
  services: {
    /** `EMAIL_PROVIDER` — same default as the functions (`resend`, `shared/email-provider.ts`). */
    emailProvider: EmailProvider
    /** `MAILGUN_USE_EU_REGION_URL` — default true, as in `services/mailgun.ts`. */
    mailgunEu: boolean
    /** `WC_CONSUMER_KEY` is set → an ERP (wineNET) reads orders via `wc-api`. */
    wcApi: boolean
  }
  ageGate: {
    enabled: boolean
    minAge: number
  }
  tracking: {
    rules: TrackingRule[]
    locations: TrackingLocations
  }
}

export type CoreContext = {
  eleventyConfig: EleventyConfig
  config: CoreConfig
  translate: TranslatorFunction
  imageBuilder: ImageUrlBuilder
  imageSizes: Record<string, PictureSize>
}