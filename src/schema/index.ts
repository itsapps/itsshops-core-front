import { stegaClean } from '@sanity/client/stega'
import { NON_VINTAGE } from '../shared/vintage'
import type {
  ResolvedVariant, ResolvedCategory, ResolvedPage, ResolvedPost, ResolvedSettings,
  ResolvedShopSettings, ResolvedShippingMethod,
} from '../types/data'
import type { CoreConfig } from '../types'
import { offerAvailability, buildShippingDetails, type ShippingContext } from './shipping'

// ─── Types ────────────────────────────────────────────────────────────────────

export type PageDoc = ResolvedVariant | ResolvedCategory | ResolvedPage | ResolvedPost

type ImageUrlFn = (image: any, width?: number, height?: number) => string

interface SchemaContext {
  locale: string
  settings: ResolvedSettings | null
  config: CoreConfig
  imageUrl: ImageUrlFn
  products: ResolvedVariant[]
  /** Set only with the checkout feature on — offers then carry `shippingDetails`. */
  shipping: ShippingContext | null
  /** Shop-wide return policy, repeated on each offer (Google's offer-level check doesn't pick up
   *  the Organization's). Null without checkout / `company.name`. */
  returnPolicy: object | null
}

/** Shop data for the merchant-listing parts (shipping, return policy). */
export interface SchemaShopData {
  shopSettings: ResolvedShopSettings | null
  shippingMethods: ResolvedShippingMethod[]
  /** Withdrawal-policy page URL (`'#'` when unset). */
  withdrawalPolicyUrl: string
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * One JSON-LD node as a `<script>`: strips stega from every string and escapes `<` as `\u003c`, so
 * CMS text containing `</script>` can't end the script. Public export — for a customer's own nodes.
 */
export function jsonLdScript(obj: object): string {
  const json = JSON.stringify(obj, (_k, v) => typeof v === 'string' ? stegaClean(v) : v)
  return `<script type="application/ld+json">${json.replace(/</g, '\\u003c')}</script>`
}

/** The site's Organization. Every use of the `@id` carries the same type (`schemaOrg.organizationType`). */
function orgRef(config: CoreConfig): object {
  return { '@type': config.schemaOrg.organizationType, '@id': `${config.baseUrl}#organization` }
}

/**
 * Shop-wide return policy (Organization level — Google's default for all offers). Withdrawal by
 * mail within the statutory 14 days; who pays postage from `returnShippingBorneBy`. Statutory
 * exceptions can't be expressed per product and are left out.
 */
function buildReturnPolicy(settings: ResolvedSettings, shop: SchemaShopData, baseUrl: string): object | undefined {
  const countries = [...new Set(shop.shippingMethods
    .filter(m => m.methodType === 'delivery')
    .flatMap(m => m.countries))]
  if (countries.length === 0) return undefined
  const returnCountry = shop.shopSettings?.returnAddress?.country || settings.company?.address?.country
  const borneBy = shop.shopSettings?.returnShippingBorneBy ?? 'customer'
  const link = shop.withdrawalPolicyUrl && shop.withdrawalPolicyUrl !== '#'
    ? baseUrl + shop.withdrawalPolicyUrl
    : undefined
  return {
    '@type':              'MerchantReturnPolicy',
    applicableCountry:    countries.length === 1 ? countries[0] : countries,
    ...(returnCountry && { returnPolicyCountry: returnCountry }),
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays:   14,
    returnMethod:         'https://schema.org/ReturnByMail',
    returnFees:           borneBy === 'merchant'
      ? 'https://schema.org/FreeReturn'
      : 'https://schema.org/ReturnFeesCustomerResponsibility',
    // Statutory withdrawal: the full price is refunded
    refundType:           'https://schema.org/FullRefund',
    ...(link && { merchantReturnLink: link }),
  }
}

/** Return policy when the shop sells online and the Organization exists (it needs `company.name`). */
function shopReturnPolicy(settings: ResolvedSettings | null, config: CoreConfig, shop?: SchemaShopData): object | undefined {
  if (!settings?.company?.name || !shop || !config.features.shop.checkout || !config.baseUrl) return undefined
  return buildReturnPolicy(settings, shop, config.baseUrl)
}

function buildOrganizationFull(settings: ResolvedSettings, config: CoreConfig, returnPolicy?: object, image?: string): object {
  const { company } = settings
  if (!company?.name) return orgRef(config)

  const addr = company.address ? {
    '@type': 'PostalAddress',
    streetAddress: [company.address.line1, company.address.line2].filter(Boolean).join(', ') || undefined,
    postalCode:       company.address.zip     || undefined,
    addressLocality:  company.address.city    || undefined,
    addressCountry:   company.address.country || undefined,
  } : undefined

  return {
    ...orgRef(config),
    name:    company.name,
    url:     config.baseUrl,
    ...(addr             && { address:   addr }),
    ...(company.email    && { email:     company.email }),
    ...(company.phone    && { telephone: company.phone }),
    ...(image            && { image }),
    ...(returnPolicy     && { hasMerchantReturnPolicy: returnPolicy }),
  }
}

function buildBreadcrumb(items: Array<{ name: string; url: string }>): object {
  return {
    '@context': 'https://schema.org',
    '@type':    'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type':    'ListItem',
      position:   i + 1,
      name:       item.name || '',
      item:       item.url,
    })),
  }
}

/** Variant titles are often just the product title — add the label ("0,75 l · 2022") to tell
 *  vintages / sizes apart. */
function variantName(variant: ResolvedVariant): string {
  return variant.label && variant.label !== variant.title ? `${variant.title} ${variant.label}` : variant.title
}

/** Google allows 1–50 characters. Without an own SKU the variant's id without its type prefix
 *  (`productVariant-<uuid>` is 51). */
function variantSku(variant: ResolvedVariant): string {
  return (variant.sku || variant._id.replace(/^productVariant-/, '')).slice(0, 50)
}

/** Brand: first manufacturer, else the site title (the shop's brand name), else the company name.
 *  Wineries sell their own brand, so Google gets brand instead of a GTIN. */
function buildBrand(variant: ResolvedVariant, settings: ResolvedSettings | null): object | undefined {
  const name = variant.manufacturers?.[0]?.name || settings?.siteTitle || settings?.company?.name
  return name ? { '@type': 'Brand', name } : undefined
}

/** No price → no offer (checkout rejects it, Google needs a price > 0). No checkout → no offer
 *  either: nothing can be bought on the site, and such a shop needn't show (or have real) prices —
 *  an Offer would claim a price and availability the page doesn't show. Shipping only on offers
 *  that can be bought now. `price` is what the customer pays (`pricing.current`, after the
 *  automatic price discounts); `priceValidUntil` only from an applied discount's end day. */
function buildOffer(variant: ResolvedVariant, url: string, seller: object | undefined, ctx: SchemaContext): object | null {
  if (!ctx.config.features.shop.checkout || !(variant.price > 0)) return null
  const availability = offerAvailability(variant, ctx.config.features.shop.stock)
  const shippingDetails = ctx.shipping && availability === 'InStock'
    ? buildShippingDetails(variant, ctx.shipping, ctx.locale)
    : []
  return {
    '@type':           'Offer',
    url,
    name:              variant.title,
    priceCurrency:     'EUR',
    price:             ((variant.pricing?.current ?? variant.price) / 100).toFixed(2),
    ...(variant.pricing?.validTo    && { priceValidUntil: variant.pricing.validTo }),
    availability:      `https://schema.org/${availability}`,
    itemCondition:     'https://schema.org/NewCondition',
    ...(seller                      && { seller }),
    ...(shippingDetails.length > 0  && { shippingDetails }),
    ...(ctx.returnPolicy            && { hasMerchantReturnPolicy: ctx.returnPolicy }),
  }
}

// ─── Per-type schema builders ─────────────────────────────────────────────────

function buildProductSchema(variant: ResolvedVariant, ctx: SchemaContext): string {
  const { settings, config, imageUrl } = ctx
  const baseUrl = config.baseUrl!
  const pageUrl = baseUrl + variant.url

  const desc = variant.seo?.metaDescription
    || variant.seo?.shareDescription
    || variant.wine?.description
    || settings?.siteShortDescription
    || ''

  const _variantImg = variant.seo?.shareImage || variant.image
  // Sanity images only (variant.image already falls back to the product image) — no VinoFact
  // bottle image: editors import it into the variant's own image in the Studio.
  const image = _variantImg ? imageUrl(_variantImg, 1200) : undefined

  const brand = buildBrand(variant, settings)

  const categories = (variant.categories ?? []).map(c => c.title).filter(Boolean)
  const category = categories.length > 0
    ? { category: categories.length === 1 ? categories[0] : categories }
    : undefined

  const seller = settings?.company?.name ? orgRef(config) : undefined

  const firstCategory = variant.categories?.[0]
  const breadcrumbItems = firstCategory
    ? [
        { name: settings?.siteTitle || '', url: baseUrl },
        { name: firstCategory.title, url: baseUrl + firstCategory.url },
        { name: variant.title, url: pageUrl },
      ]
    : [
        { name: settings?.siteTitle || '', url: baseUrl },
        { name: variant.title, url: pageUrl },
      ]
  const breadcrumb = jsonLdScript(buildBreadcrumb(breadcrumbItems))

  // A Product without offers is an invalid item for Google — no product markup at all then.
  const offers = buildOffer(variant, pageUrl, seller, ctx)
  if (!offers) return breadcrumb

  const additionalProperty: object[] = []
  if (variant.wine?.alcohol != null) {
    additionalProperty.push({ '@type': 'PropertyValue', name: 'Alkohol', value: `${variant.wine.alcohol}%` })
  }
  // "N.V." is no vintage year — schema.org gets nothing rather than a non-year "Jahrgang"
  if (variant.wine?.vintage && stegaClean(variant.wine.vintage) !== NON_VINTAGE) {
    additionalProperty.push({ '@type': 'PropertyValue', name: 'Jahrgang', value: variant.wine.vintage })
  }
  if (variant.wine?.volume != null) {
    additionalProperty.push({ '@type': 'PropertyValue', name: 'Füllmenge', value: `${variant.wine.volume / 1000} l` })
  }

  const siblingPages = (variant.siblings ?? [])
    .map(s => ctx.products.find(p => p._id === s._id))
    .filter((p): p is ResolvedVariant => p != null)

  if (siblingPages.length === 0) {
    return jsonLdScript({
      '@context': 'https://schema.org',
      '@type':    'Product',
      name:       variant.title,
      url:        pageUrl,
      sku:        variantSku(variant),
      ...(desc                           && { description: desc }),
      ...(image                          && { image }),
      ...(brand                          && { brand }),
      ...category,
      ...(additionalProperty.length > 0  && { additionalProperty }),
      offers,
    }) + breadcrumb
  }

  // Variants with their own pages: Google's multi-page ProductGroup — this page's variant in full,
  // the siblings as URL-only stubs. Volume is the only variant axis Google knows (`size`).
  const groupId = variant.product._id
  const variesBySize = variant.wine?.volume != null
    && siblingPages.some(p => p.wine?.volume != null && p.wine.volume !== variant.wine!.volume)
  const groupDesc = variant.product.description?.replace(/\s+/g, ' ').trim() || desc

  return jsonLdScript({
    '@context':     'https://schema.org',
    '@type':        'ProductGroup',
    '@id':          `${baseUrl}#product-${groupId}`,
    name:           variant.product.title || variant.title,
    productGroupID: groupId,
    ...(groupDesc     && { description: groupDesc }),
    ...(brand         && { brand }),
    ...category,
    ...(variesBySize  && { variesBy: 'https://schema.org/size' }),
    hasVariant: [
      {
        '@type':              'Product',
        name:                 variantName(variant),
        url:                  pageUrl,
        sku:                  variantSku(variant),
        inProductGroupWithID: groupId,
        ...(desc                           && { description: desc }),
        ...(image                          && { image }),
        ...(variesBySize                   && { size: `${variant.wine!.volume! / 1000} l` }),
        ...(additionalProperty.length > 0  && { additionalProperty }),
        offers,
      },
      ...siblingPages.map(p => ({ '@type': 'Product', url: baseUrl + p.url })),
    ],
  }) + breadcrumb
}

function buildCategorySchema(category: ResolvedCategory, ctx: SchemaContext): string {
  const { settings, config, products } = ctx
  const baseUrl = config.baseUrl!
  const pageUrl = baseUrl + category.url

  const desc = category.seo?.metaDescription
    || category.seo?.shareDescription
    || category.description
    || ''

  const categoryProducts = products.filter(p =>
    (p.categories ?? []).some(c => c._id === category._id)
  )

  // Summary list (plain ListItems): Google wants product markup only on product pages.
  const itemListElement = categoryProducts.map((p, i) => ({
    '@type':  'ListItem',
    position: i + 1,
    url:      baseUrl + p.url,
    name:     variantName(p),
  }))

  const breadcrumbItems = [
    { name: settings?.siteTitle || '', url: baseUrl },
    { name: category.title, url: pageUrl },
  ]

  return jsonLdScript({
    '@context':    'https://schema.org',
    '@type':       'ItemList',
    name:          category.title,
    url:           pageUrl,
    ...(desc    && { description: desc }),
    numberOfItems: itemListElement.length,
    itemListElement,
  }) + jsonLdScript(buildBreadcrumb(breadcrumbItems))
}

function buildBlogPostingSchema(post: ResolvedPost, ctx: SchemaContext): string {
  const { locale, settings, config, imageUrl } = ctx
  const baseUrl = config.baseUrl!
  const pageUrl = baseUrl + post.url

  const desc = post.seo?.metaDescription
    || post.seo?.shareDescription
    || settings?.siteShortDescription
    || ''

  const _postImg = post.seo?.shareImage || (post.image as any)
  const image    = _postImg ? imageUrl(_postImg, 1200) : undefined
  const isPartOf = { '@type': 'WebSite', '@id': baseUrl }
  const author   = settings?.company?.name ? orgRef(config) : undefined
  const publisher = settings?.company?.name ? orgRef(config) : undefined

  return jsonLdScript({
    '@context':  'https://schema.org',
    '@type':     'BlogPosting',
    headline:    post.title,
    url:         pageUrl,
    inLanguage:  locale,
    ...(desc                  && { description: desc }),
    ...(image                 && { image }),
    ...(post.publishedAt      && { datePublished: post.publishedAt }),
    ...(author                && { author }),
    ...(publisher             && { publisher }),
    isPartOf,
  })
}

function buildWebPageSchema(page: ResolvedPage, ctx: SchemaContext): string {
  const { locale, settings, config, imageUrl } = ctx
  const baseUrl = config.baseUrl!
  const pageUrl = baseUrl + page.url

  const desc = page.seo?.metaDescription
    || page.seo?.shareDescription
    || settings?.siteShortDescription
    || ''

  const _pageImg = page.seo?.shareImage || (page.image as any)
  const image    = _pageImg ? imageUrl(_pageImg, 1200) : undefined
  const isPartOf = { '@type': 'WebSite', '@id': baseUrl }

  return jsonLdScript({
    '@context':  'https://schema.org',
    '@type':     'WebPage',
    name:        page.title,
    url:         pageUrl,
    inLanguage:  locale,
    ...(desc    && { description: desc }),
    ...(image   && { image }),
    isPartOf,
  })
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function buildWebSiteSchema(
  settings: ResolvedSettings | null,
  config: CoreConfig,
  locale: string,
  shop?: SchemaShopData,
  imageUrl?: ImageUrlFn,
): string {
  if (!settings || !config.baseUrl) return ''
  const baseUrl  = config.baseUrl
  const hasOrg   = !!settings.company?.name
  const returnPolicy = shopReturnPolicy(settings, config, shop)
  const image = settings.defaultShareImage && imageUrl ? imageUrl(settings.defaultShareImage, 1200) : undefined

  const website = jsonLdScript({
    '@context':  'https://schema.org',
    '@type':     'WebSite',
    '@id':       baseUrl,
    name:        settings.siteTitle || '',
    url:         baseUrl,
    inLanguage:  locale,
    ...(settings.siteShortDescription && { description: settings.siteShortDescription }),
    ...(hasOrg                        && { publisher: orgRef(config) }),
  })

  const organization = hasOrg
    ? jsonLdScript({ '@context': 'https://schema.org', ...buildOrganizationFull(settings, config, returnPolicy, image) })
    : ''

  return website + '\n' + organization
}

export function buildPageDocSchema(
  pageDoc: PageDoc,
  locale: string,
  settings: ResolvedSettings | null,
  config: CoreConfig,
  imageUrl: ImageUrlFn,
  products: ResolvedVariant[] = [],
  shop?: SchemaShopData,
): string {
  if (!config.baseUrl) return ''

  const shipping: ShippingContext | null = shop && config.features.shop.checkout
    ? {
        methods: shop.shippingMethods,
        freeShippingCalculation: shop.shopSettings?.freeShippingCalculation ?? 'beforeDiscount',
      }
    : null
  const returnPolicy = shopReturnPolicy(settings, config, shop) ?? null
  const ctx: SchemaContext = { locale, settings, config, imageUrl, products, shipping, returnPolicy }

  switch (pageDoc._type) {
    case 'productVariant': return buildProductSchema(pageDoc, ctx)
    case 'category':       return buildCategorySchema(pageDoc, ctx)
    case 'post':           return buildBlogPostingSchema(pageDoc, ctx)
    case 'page':           return buildWebPageSchema(pageDoc, ctx)
  }
}
