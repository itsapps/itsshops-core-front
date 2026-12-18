import type {
  ExpressCheckoutAddress,
  StripeExpressCheckoutElement,
  StripeExpressCheckoutElementClickEvent,
  StripeExpressCheckoutElementConfirmEvent,
  StripeExpressCheckoutElementShippingAddressChangeEvent,
  StripeExpressCheckoutElementShippingRateChangeEvent,
} from '@stripe/stripe-js'
import type {
  CalculateResponse,
  ShippingMethodResponse,
  AddressInput,
  ValidatedCartItemResponse,
  AppliedDiscountResponse,
} from '../shared/checkout-api.js'
import type { CheckoutStripe, StripeContact } from './checkout-stripe.js'

// Stripe ExpressCheckout shapes (subset).
type LineItem = { name: string; amount: number }
type StripeShippingRate = { id: string; amount: number; displayName: string }
type ResolvedClickPayload = { lineItems: LineItem[]; shippingRates?: StripeShippingRate[] }

export type ExpressLabels = {
  shipping: string  // e.g. 'Versand'
  pickup?: string   // e.g. 'Abholung'
}

export type ExpressCheckoutConfig = {
  stripe: CheckoutStripe
  container: HTMLElement
  returnUrl: string
  allowedCountries: string[]
  labels: ExpressLabels
  /** Snapshot of the latest calculate response — provides cart + shipping rates for the click payload. */
  getLatest: () => CalculateResponse | null
  /** Recalculate when express element provides a new partial address. */
  onAddressChange: (partial: { country: string; city?: string; zip?: string; state?: string }) => Promise<CalculateResponse | null>
  /** Recalculate when express element provides a new shipping rate selection. */
  onRateChange: (shippingMethodId: string) => Promise<CalculateResponse | null>
  /** Create the PaymentIntent + orderMeta for the express order. */
  onCreatePayment: (input: {
    /** Delivery: the wallet's shipping address; pickup: its billing address (the page's main fields). */
    shipping: AddressInput
    /** Delivery only: the wallet's billing address; absent → the server bills the shipping address. */
    billing?: AddressInput
    email: string
    phone?: string
    shippingMethodId: string
    /** The last calculation the wallet sheet showed (lines + total); `null` = none seen. */
    shownCalculation: CalculateResponse | null
  }) => Promise<{ clientSecret: string } | { error: string }>
  /** The wallet sheet was closed without paying (the page restores its own amount). */
  onCancel?: () => void
  /** Fired once when Stripe reports the express element has rendered at least one payment method. */
  onReady?: (event: { availablePaymentMethods?: Record<string, boolean> }) => void
  /** Fired when confirmPayment returns an error (e.g. card declined) so the page can show a message. */
  onError?: (message: string) => void
}

// ── Mapping helpers ──────────────────────────────────────────────────────────

export function buildLineItems(
  items: ValidatedCartItemResponse[],
  selectedShipping: ShippingMethodResponse | undefined,
  shippingLabel: string,
  appliedDiscounts: AppliedDiscountResponse[] = [],
): LineItem[] {
  const lines: LineItem[] = items.map(i => ({
    name: `${i.quantity}x ${i.title}${i.subtitle ? ` ${i.subtitle}` : ''}`,
    amount: i.price * i.quantity,
  }))
  if (selectedShipping) {
    lines.push({
      name: `${shippingLabel} (${selectedShipping.title})`,
      amount: selectedShipping.price,
    })
  }
  for (const discount of appliedDiscounts) {
    // Shipping discounts are already reflected in the shipping rate being 0 — a separate
    // negative line would break the sum.
    if (discount.amount > 0 && discount.target !== 'shipping') {
      lines.push({
        name: discount.title || discount.code || '',
        amount: -discount.amount,
      })
    }
  }
  return lines
}

/** The wallet's shipping rates: delivery methods only — a pickup is chosen on the page. */
export function buildShippingRates(methods: ShippingMethodResponse[]): StripeShippingRate[] {
  return methods.filter(m => m.methodType === 'delivery').map(m => ({
    id: m._id,
    amount: m.price,
    displayName: m.title,
  }))
}

/** Delivery-mode sheet payload; `null` when no delivery method serves the wallet's address. */
export function buildPayloadFromCalculation(calc: CalculateResponse, shippingLabel: string): ResolvedClickPayload | null {
  const shippingRates = buildShippingRates(calc.shippingMethods)
  if (shippingRates.length === 0) return null
  const selected = calc.shippingMethods.find(m => m._id === calc.selectedShippingMethodId && m.methodType === 'delivery')
  return {
    lineItems: buildLineItems(calc.items, selected, shippingLabel, calc.appliedDiscounts),
    shippingRates,
  }
}

/**
 * Pickup-mode click payload: the page's calculation (its total doesn't depend on the wallet's
 * billing country — pickup is taxed by the pickup location), no shipping rates.
 */
export function buildPickupPayload(calc: CalculateResponse, pickupId: string, pickupLabel: string): ResolvedClickPayload {
  const method = calc.shippingMethods.find(m => m._id === pickupId)
  return { lineItems: buildLineItems(calc.items, method, pickupLabel, calc.appliedDiscounts) }
}

/**
 * A wallet name + address as an order address; `null` without a name, street or country. Wallets
 * only provide the full name — don't guess first/last name here: orders only need `name`; the
 * wineNET export splits it when needed (netlify/utils/name.ts).
 */
export function walletAddress(
  source: { name?: string | null; address?: Partial<ExpressCheckoutAddress> | null } | null | undefined,
  phone?: string,
): AddressInput | null {
  const a = source?.address
  if (!source?.name || !a?.line1 || !a.country) return null
  return {
    name: source.name,
    line1: a.line1,
    ...(a.line2 && { line2: a.line2 }),
    city: a.city ?? '',
    country: a.country,
    zip: a.postal_code ?? '',
    ...(a.state && { state: a.state }),
    ...(phone && { phone }),
  }
}

/** An order address in Stripe's shape (billing details / PaymentIntent shipping). */
function stripeContact(a: AddressInput, phone?: string): StripeContact {
  const p = phone ?? a.phone
  return {
    name: a.name,
    ...(p && { phone: p }),
    address: {
      line1: a.line1,
      ...(a.line2 && { line2: a.line2 }),
      city: a.city,
      country: a.country,
      postal_code: a.zip,
      ...(a.state && { state: a.state }),
    },
  }
}

// ── Class ────────────────────────────────────────────────────────────────────

export class CheckoutExpress {
  private element: StripeExpressCheckoutElement | null = null
  private config: ExpressCheckoutConfig
  private lastAddress: { country: string; city?: string; zip?: string; state?: string } | null = null
  /** The calculation the wallet sheet last showed (address or rate change); reset on cancel. */
  private shownCalculation: CalculateResponse | null = null
  /** The pickup method chosen on the page (pickup mode: no shipping address in the sheet). */
  private pickupId: string | null = null

  constructor(config: ExpressCheckoutConfig) {
    this.config = config
  }

  /** No wallet in this browser — the element was dropped and is never created again. */
  private unavailable = false

  /**
   * Create + mount the element for the current mode. Both modes ask the sheet for the billing
   * address (it goes on the invoice); delivery also for the shipping address, pickup not (no
   * shipping rates then). The billing address takes every country.
   */
  mount(): void {
    const element = this.config.stripe.createExpressCheckoutElement({
      paymentMethods: {
        amazonPay: 'never',
        link: 'never',
        paypal: 'never',
      },
      emailRequired: true,
      ...(this.pickupId
        ? { shippingAddressRequired: false, billingAddressRequired: true }
        : {
            shippingAddressRequired: true,
            billingAddressRequired: true,
            allowedShippingCountries: this.config.allowedCountries,
          }),
    })
    if (!element) return
    this.element = element

    element.mount(this.config.container)

    element.on('ready', e => {
      const available = (e as { availablePaymentMethods?: Record<string, boolean> }).availablePaymentMethods
      const hasAny = available ? Object.values(available).some(Boolean) : false
      if (hasAny) this.config.onReady?.({ availablePaymentMethods: available })
      // No wallet in this browser (e.g. Firefox desktop: no Klarna, Apple/Google Pay only with
      // 'always'): drop the element so its iframe doesn't keep a blank box on the page.
      else {
        this.unavailable = true
        this.destroy()
      }
    })
    element.on('click', e => this.handleClick(e))
    element.on('shippingaddresschange', e => this.handleShippingAddressChange(e))
    element.on('shippingratechange', e => this.handleShippingRateChange(e))
    element.on('confirm', e => this.handleConfirm(e))
    element.on('cancel', () => {
      this.lastAddress = null
      this.shownCalculation = null
      this.config.onCancel?.()
    })
  }

  destroy(): void {
    this.element?.unmount()
    // destroy, not only unmount: an Elements instance holds one express element at a time.
    this.element?.destroy?.()
    this.element = null
  }

  getLastCountry(): string | null {
    return this.lastAddress?.country ?? null
  }

  /**
   * Pickup chosen on the page (`methodId`) or delivery (`null`): the sheet then asks for the
   * billing address instead of a shipping address. A mode change **re-creates** the element —
   * `element.update({ shippingAddressRequired: false })` is refused by Stripe ("You must specify
   * `shippingAddressRequired: true` when providing `shippingRates`") once a click/address
   * answer gave it shipping rates (seen on staging, Safari Apple Pay, 2026-11-19).
   */
  setPickup(methodId: string | null): void {
    const changed = (methodId === null) !== (this.pickupId === null)
    this.pickupId = methodId
    if (!changed || !this.element || this.unavailable) return
    this.lastAddress = null
    this.shownCalculation = null
    this.destroy()
    this.mount()
  }

  // ── Event handlers ──────────────────────────────────────────────────────

  private handleClick(event: StripeExpressCheckoutElementClickEvent): void {
    const calc = this.config.getLatest()
    if (!calc) return
    if (this.pickupId) {
      // No address/rate events follow in pickup mode — what the sheet shows is this calculation.
      event.resolve(buildPickupPayload(calc, this.pickupId, this.config.labels.pickup ?? this.config.labels.shipping))
      this.shownCalculation = calc
      return
    }
    // Pass line items without shipping — the shippingaddresschange event fires
    // immediately with the user's actual wallet address and recalculates the
    // correct shipping methods for their country.
    event.resolve({
      lineItems: buildLineItems(calc.items, undefined, this.config.labels.shipping, calc.appliedDiscounts),
      shippingRates: [],
    })
  }

  private async handleShippingAddressChange(
    event: StripeExpressCheckoutElementShippingAddressChangeEvent,
  ): Promise<void> {
    const a = event.address
    const partial = {
      country: a.country,
      city: a.city,
      zip: a.postal_code,
      ...(a.state && { state: a.state }),
    }
    this.lastAddress = partial

    const calc = await this.config.onAddressChange(partial)
    this.showCalculation(event, calc)
  }

  private async handleShippingRateChange(
    event: StripeExpressCheckoutElementShippingRateChangeEvent,
  ): Promise<void> {
    const calc = await this.config.onRateChange(event.shippingRate.id)
    this.showCalculation(event, calc)
  }

  /**
   * Answer an address/rate change with a recalculation. The Elements amount must match the line
   * items Stripe gets (it refuses line items above the amount), so it is updated first — the
   * wallet's total can differ from the page's (another country's shipping, a price changed since
   * the page calculated). Any failure rejects the event, so the sheet never hangs.
   */
  private showCalculation(
    event: { resolve: (payload: ResolvedClickPayload) => void; reject: () => void },
    calc: CalculateResponse | null,
  ): void {
    if (!calc) {
      event.reject()
      return
    }
    const payload = buildPayloadFromCalculation(calc, this.config.labels.shipping)
    if (!payload) {
      // Only pickup methods for this address: the wallet can't deliver there.
      event.reject()
      return
    }
    try {
      this.config.stripe.updateAmount(calc.totals.grandTotal)
      event.resolve(payload)
      this.shownCalculation = calc
    } catch (err) {
      console.error('[checkout] express calculation could not be shown', err)
      event.reject()
    }
  }

  private async handleConfirm(event: StripeExpressCheckoutElementConfirmEvent): Promise<void> {
    const pickupId = this.pickupId
    const email = event.billingDetails?.email
    const phone = event.billingDetails?.phone
    const shippingRateId = pickupId ?? event.shippingRate?.id
    // Delivery: the shipping address + rate, and the billing address for the invoice (incomplete
    // → none: the server bills the shipping address). Pickup: the billing address (with the
    // phone, as the page's main fields) + the page's pickup.
    const shipping = pickupId
      ? walletAddress(event.billingDetails, phone)
      : walletAddress(event.shippingAddress)
    const billing = pickupId ? null : walletAddress(event.billingDetails, phone)

    if (!shipping || !email || !shippingRateId) {
      event.paymentFailed({ reason: 'fail' })
      return
    }

    const result = await this.config.onCreatePayment({
      shipping,
      ...(billing && { billing }),
      email,
      phone,
      shippingMethodId: shippingRateId,
      shownCalculation: this.shownCalculation,
    })

    if ('error' in result) {
      event.paymentFailed({ reason: 'fail' })
      return
    }

    const confirmResult = await this.config.stripe.confirmPaymentWithDetails(
      result.clientSecret,
      this.config.returnUrl,
      pickupId
        ? { email, billing: stripeContact(shipping, phone) }
        : {
            email,
            billing: stripeContact(billing ?? shipping, phone),
            shipping: stripeContact(shipping, phone),
          },
    )

    if (confirmResult.error) {
      this.config.onError?.(confirmResult.error.message)
      return
    }
    // On success Stripe redirects to returnUrl. Cart cleared on order-thanks page.
  }
}
