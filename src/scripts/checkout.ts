import {
  getCart,
  updateQuantity,
  removeItem,
  removeItems,
  syncCartFromServer,
  emptyCartChanges,
  hasCartChanges,
  getAppliedCouponCode,
  setAppliedCouponCode,
  clearAppliedCouponCode,
  type CartItem,
  type CartChanges,
} from './cart-store.js'
import { mustReconfirm, expressMustReconfirm, renderChanges, changeMessages, type ChangeLabels } from './checkout-changes.js'
import { calculatePayment, createPayment, CheckoutValidationError, CheckoutIOError } from './checkout-api.js'
import { CheckoutForm } from './checkout-form.js'
import { CheckoutShipping } from './checkout-shipping.js'
import { CheckoutFulfillment } from './checkout-fulfillment.js'
import { COUNTRY_CODES } from '../shared/countries.js'
import { CheckoutSummary } from './checkout-summary.js'
import { pageFormatLocale } from './price.js'
import { CheckoutStripe } from './checkout-stripe.js'
import { CheckoutExpress } from './checkout-express.js'
import { CheckoutCoupon, shouldClearStoredCode, type CouponLabels } from './checkout-coupon.js'
import { buildOrderSnapshot, saveOrderSnapshot, paymentIntentIdFromSecret } from './order-snapshot.js'
import { savePendingPayment, reconcilePendingPayment } from './pending-payment.js'
import type { CalculateResponse, CheckoutCartItem, CouponErrorResponse, SupportedCountry } from '../shared/checkout-api.js'

function dispatch(name: string, detail?: unknown): void {
  document.dispatchEvent(new CustomEvent(name, { detail }))
}

export async function initCheckout(): Promise<void> {
  const container = document.querySelector<HTMLElement>('[data-checkout]')!
  if (!container) return

  const apiUrl = container.dataset.checkoutApi ?? '/api/payment/create'
  const stripeKey = container.dataset.stripeKey
  const returnUrl = container.dataset.returnUrl ?? window.location.origin
  const locale = document.documentElement.lang || 'de'
  const currency = container.dataset.currency ?? 'EUR'
  const currencyLabel = container.dataset.currencyLabel

  const t = {
    subtotal: container.dataset.tSubtotal ?? 'Subtotal',
    shipping: container.dataset.tShipping ?? 'Shipping',
    pickup: container.dataset.tPickup ?? 'Pickup',
    addressDelivery: container.dataset.tAddressDelivery ?? 'Delivery',
    addressBilling: container.dataset.tAddressBilling ?? 'Billing address',
    fulfillmentDelivery: container.dataset.tFulfillmentDelivery ?? 'Delivery',
    fulfillmentFree: container.dataset.tFulfillmentFree ?? 'free',
    fulfillmentReadyIn: container.dataset.tFulfillmentReadyIn ?? 'Ready for pickup in: {time}',
    fulfillmentHoldPeriod: container.dataset.tFulfillmentHoldPeriod ?? "We'll hold your order for {days} days.",
    deliveryUnavailable: container.dataset.tFulfillmentDeliveryUnavailable ?? "Delivery to this country isn't possible – pickup selected.",
    deliveryUnavailableShort: container.dataset.tFulfillmentDeliveryUnavailableShort ?? "Delivery to this country isn't possible.",
    pickupSelected: container.dataset.tFulfillmentPickupSelected ?? 'Pickup selected.',
    deliverySelected: container.dataset.tFulfillmentDeliverySelected ?? 'Delivery selected.',
    total: container.dataset.tTotal ?? 'Total',
    vat: container.dataset.tVat ?? 'VAT',
    vatExempt: container.dataset.tVatExempt ?? 'VAT exempt',
    freeShipping: container.dataset.tFreeShipping ?? 'Free shipping',
    cartEmpty: container.dataset.tCartEmpty ?? 'Cart is empty',
    error: container.dataset.tError ?? 'An error occurred. Please try again.',
    serviceError: container.dataset.tServiceError ?? 'A technical error occurred. Please try again later.',
    available: container.dataset.tAvailable ?? 'available',
    errorEmail: container.dataset.tErrorEmail ?? 'Valid email required',
    errorPrename: container.dataset.tErrorPrename ?? 'First name is required',
    errorLastname: container.dataset.tErrorLastname ?? 'Last name is required',
    errorStreet: container.dataset.tErrorStreet ?? 'Address is required',
    errorCity: container.dataset.tErrorCity ?? 'City is required',
    errorZip: container.dataset.tErrorZip ?? 'Postal code is required',
    errorZipFormat: container.dataset.tErrorZipFormat ?? 'Invalid postal code format',
    errorCountry: container.dataset.tErrorCountry ?? 'Country is required',
    discount: container.dataset.tDiscount ?? 'Discount',
    couponApply: container.dataset.tCouponApply ?? 'Apply',
    couponRemove: container.dataset.tCouponRemove ?? 'Remove',
    couponApplied: container.dataset.tCouponApplied ?? 'Coupon applied',
    couponErrorFallback: container.dataset.tCouponError ?? 'Could not apply coupon',
    couponErrorNotFound: container.dataset.tCouponNotFound ?? 'Coupon not found',
    couponErrorDisabled: container.dataset.tCouponDisabled ?? 'Coupon is disabled',
    couponErrorExpired: container.dataset.tCouponExpired ?? 'Coupon has expired',
    couponErrorNotYet: container.dataset.tCouponNotYet ?? 'Coupon is not yet valid',
    couponErrorExhausted: container.dataset.tCouponExhausted ?? 'Coupon limit reached',
    couponErrorBelowMinimum: container.dataset.tCouponBelowMinimum ?? 'Cart total is below the coupon minimum',
    couponErrorNotApplicable: container.dataset.tCouponNotApplicable ?? 'This coupon applies to no item in your cart',
    couponErrorLimitPerEmail: container.dataset.tCouponLimitPerEmail ?? 'This coupon has already been used with this email address',
    couponErrorBelowMinQuantity: container.dataset.tCouponBelowMinQuantity ?? 'Too few matching items for this coupon',
    couponErrorNotCombinable: container.dataset.tCouponNotCombinable ?? 'Cannot be combined with “{title}”',
    couponNotDiscounted: container.dataset.tCouponNotDiscounted ?? 'Not discounted: {items}',
  }

  const changeLabels: ChangeLabels = {
    intro: container.dataset.tChangesIntro ?? 'Your cart has been updated:',
    removed: container.dataset.tChangesRemoved ?? '{title} is no longer available and has been removed from your cart.',
    price: container.dataset.tChangesPrice ?? 'The price of {title} has changed: {from} → {to}.',
    quantity: container.dataset.tChangesQuantity ?? 'Only {quantity} of {title} are available.',
    contents: container.dataset.tChangesContents ?? 'The contents of {title} have changed: {contents}.',
    reconfirm: container.dataset.tChangesReconfirm ?? 'Please review your order and confirm again.',
  }

  if (!stripeKey) {
    console.error('[checkout] Missing data-stripe-key attribute')
    return
  }

  // ── DOM elements ──────────────────────────────────────────────────────
  const formEl = container.querySelector<HTMLFormElement>('[data-checkout-form]')
  const itemsEl = container.querySelector<HTMLElement>('[data-checkout-items]')
  const totalsEl = container.querySelector<HTMLElement>('[data-checkout-totals]')
  const shippingEl = container.querySelector<HTMLElement>('[data-checkout-shipping]')
  const paymentEl = container.querySelector<HTMLElement>('[data-checkout-payment]')
  const expressEl = container.querySelector<HTMLElement>('[data-checkout-express]')
  const orDividerEl = container.querySelector<HTMLElement>('[data-checkout-or-divider]')
  const submitBtn = container.querySelector<HTMLButtonElement>('[data-checkout-submit]')
  const errorEl = container.querySelector<HTMLElement>('[data-checkout-error-global]')
  const serviceErrorEl = container.querySelector<HTMLElement>('[data-checkout-service-error]')
  const progressEl = container.querySelector<HTMLElement>('[data-checkout-progress]')
  const countrySelect = container.querySelector<HTMLSelectElement>('[data-checkout-country]')
  const billingCountrySelect = container.querySelector<HTMLSelectElement>('[data-checkout-billing-country]')
  const couponEl = container.querySelector<HTMLElement>('[data-checkout-coupon]')
  const changesEl = container.querySelector<HTMLElement>('[data-checkout-changes]')
  const fulfillmentEl = container.querySelector<HTMLElement>('[data-checkout-fulfillment]')
  const fulfillmentStatusEl = container.querySelector<HTMLElement>('[data-checkout-fulfillment-status]')

  if (!formEl || !itemsEl || !totalsEl || !shippingEl || !paymentEl || !submitBtn) {
    console.error('[checkout] Missing required DOM elements')
    return
  }
  // Local non-null aliases — narrowing through closures defined below is unreliable.
  const paymentMount: HTMLElement = paymentEl

  // ── Load Stripe ───────────────────────────────────────────────────────
  const { loadStripe } = await import('@stripe/stripe-js')
  const stripe = await loadStripe(stripeKey)
  if (!stripe) {
    console.error('[checkout] Failed to load Stripe')
    return
  }

  // ── Initialize modules ────────────────────────────────────────────────
  const form = new CheckoutForm(formEl, {
    email: t.errorEmail,
    prename: t.errorPrename,
    lastname: t.errorLastname,
    street: t.errorStreet,
    city: t.errorCity,
    zip: t.errorZip,
    zipFormat: t.errorZipFormat,
    country: t.errorCountry,
  })
  const shipping = new CheckoutShipping(shippingEl)
  const fulfillment = fulfillmentEl
    ? new CheckoutFulfillment(fulfillmentEl, {
        delivery: t.fulfillmentDelivery,
        free: t.fulfillmentFree,
        readyIn: t.fulfillmentReadyIn,
        holdPeriod: t.fulfillmentHoldPeriod,
      })
    : null
  /** The method the request asks for: the chosen pickup, else the chosen delivery method. */
  const selectedMethodId = (): string | undefined => fulfillment?.getPickupId() ?? shipping.getSelectedId()
  const summary = new CheckoutSummary(itemsEl, totalsEl, pageFormatLocale() || locale, currency, currencyLabel, {
    subtotal: t.subtotal,
    shipping: t.shipping,
    total: t.total,
    vat: t.vat,
    vatExempt: t.vatExempt,
    available: t.available,
    discount: t.discount,
    free: t.fulfillmentFree,
  })
  const stripeCheckout = new CheckoutStripe(stripe)

  const couponLabels: CouponLabels = {
    apply: t.couponApply,
    remove: t.couponRemove,
    applied: t.couponApplied,
    errorFallback: t.couponErrorFallback,
    errors: {
      COUPON_NOT_FOUND: t.couponErrorNotFound,
      COUPON_DISABLED: t.couponErrorDisabled,
      COUPON_EXPIRED: t.couponErrorExpired,
      COUPON_NOT_YET_VALID: t.couponErrorNotYet,
      COUPON_EXHAUSTED: t.couponErrorExhausted,
      COUPON_BELOW_MINIMUM: t.couponErrorBelowMinimum,
      COUPON_NOT_APPLICABLE: t.couponErrorNotApplicable,
      COUPON_LIMIT_PER_EMAIL: t.couponErrorLimitPerEmail,
      COUPON_BELOW_MIN_QUANTITY: t.couponErrorBelowMinQuantity,
      COUPON_NOT_COMBINABLE: t.couponErrorNotCombinable,
    },
    notDiscounted: t.couponNotDiscounted,
  }
  const coupon = couponEl ? new CheckoutCoupon(couponEl, couponLabels) : null

  // A previous payment that never reached the thanks page may have completed — clear its cart first.
  await reconcilePendingPayment()

  // Build cart items from store
  const cart = getCart()
  if (cart.length === 0) {
    container.innerHTML = `<p data-checkout-empty>${t.cartEmpty}</p>`
    return
  }

  const toRequestItems = (items: CartItem[]): CheckoutCartItem[] => items.map(item => ({
    variantId: item.id,
    quantity: item.quantity,
    title: item.title,
    ...(item.subtitle && { subtitle: item.subtitle }),
  }))
  let cartItems: CheckoutCartItem[] = toRequestItems(cart)

  summary.renderCartItems(cart)
  // Live snapshot of local cart entries by id — used by renderItems to keep titles
  // consistent with the product page / cart sidebar even after server recalculation.
  const localCartMap = new Map<string, CartItem>(cart.map(item => [item.id, item]))

  /** Re-read the stored cart (after a server sync) into the request items and the local map. */
  function refreshFromStore(): CartItem[] {
    const stored = getCart()
    cartItems = toRequestItems(stored)
    localCartMap.clear()
    for (const item of stored) localCartMap.set(item.id, item)
    return stored
  }

  /**
   * The cart is empty: the empty message, keeping the change notice (focused, so it's read).
   * Without a notice the message takes the focus only with `focus` (the customer removed the
   * last line — its button is gone); a cart the server emptied leaves the focus alone.
   */
  function showEmptyCart(changes: CartChanges = emptyCartChanges(), { focus = false } = {}): void {
    const empty = document.createElement('p')
    empty.setAttribute('data-checkout-empty', '')
    empty.tabIndex = -1
    empty.textContent = t.cartEmpty
    if (changesEl && hasCartChanges(changes)) {
      container.replaceChildren(changesEl, empty)
      changesEl.focus()
    } else {
      container.replaceChildren(empty)
      if (focus) empty.focus()
    }
  }

  /** Show (or clear) the change notice; report non-empty change lists to listeners. */
  function showChanges(changes: CartChanges, options: { reconfirm?: boolean; focus?: boolean } = {}): void {
    if (changesEl) {
      renderChanges(changesEl, changes, changeLabels, summary.formatPrice.bind(summary), { reconfirm: options.reconfirm })
      if (options.focus) changesEl.focus()
    }
    if (hasCartChanges(changes)) dispatch('checkout:cart-changed', changes)
  }

  /** Sync the stored cart with a server answer; `null` when it emptied the cart (already shown). */
  function syncFromResponse(response: CalculateResponse): CartChanges | null {
    const changes = syncCartFromServer(response)
    if (refreshFromStore().length === 0) {
      showChanges(changes)
      showEmptyCart(changes)
      return null
    }
    return changes
  }

  // Wire qty changes and removals from summary to cart store + recalculate
  summary.setEvents({
    onQuantityChange(variantId, quantity) {
      updateQuantity(variantId, quantity)
      const item = cartItems.find(i => i.variantId === variantId)
      if (item) item.quantity = quantity
      debouncedRecalculate()
    },
    onRemove(variantId) {
      removeItem(variantId)
      cartItems = cartItems.filter(i => i.variantId !== variantId)
      localCartMap.delete(variantId)
      if (cartItems.length === 0) {
        showEmptyCart(undefined, { focus: true })
        return
      }
      debouncedRecalculate()
    },
  })

  // ── Debounced recalculate (for rapid qty changes) ──────────────────
  let recalcTimer: ReturnType<typeof setTimeout> | null = null
  function debouncedRecalculate(): void {
    if (recalcTimer) clearTimeout(recalcTimer)
    recalcTimer = setTimeout(() => {
      const country = form.getCountry() || lastResponse?.selectedCountry
      calculate({ country, shippingMethodId: selectedMethodId() })
    }, 400)
  }

  // ── Coupon ────────────────────────────────────────────────────────────
  /**
   * Take a response's coupon state (calculate and both submit paths): a stored code the server
   * rejected is dropped — so it doesn't keep producing the same error (or, on the express path,
   * come back via the reconfirm calculate) — unless a code discount is still applied (automatic
   * discounts don't count). `couponError` overrides an empty response error (the reconfirm
   * calculate after a per-email drop no longer sends the code, so it can't report it itself).
   */
  function applyCouponState(response: CalculateResponse, couponError: CouponErrorResponse | null = null): void {
    const error = response.couponError ?? couponError
    if (shouldClearStoredCode(response)) clearAppliedCouponCode()
    const skipped = new Set(response.notDiscountedVariantIds)
    const titles = response.items.filter(item => skipped.has(item.variantId)).map(item => item.title)
    coupon?.render(response.appliedDiscounts, error, titles)
  }

  coupon?.setEvents({
    onApply(code) {
      setAppliedCouponCode(code)
      const country = form.getCountry() || lastResponse?.selectedCountry
      calculate({ country, shippingMethodId: selectedMethodId() })
    },
    onRemove() {
      clearAppliedCouponCode()
      const country = form.getCountry() || lastResponse?.selectedCountry
      calculate({ country, shippingMethodId: selectedMethodId() })
    },
  })

  // ── State ─────────────────────────────────────────────────────────────
  let lastResponse: CalculateResponse | null = null
  let orderMetaId: string | undefined
  let isSubmitting = false

  // ── Error handling ────────────────────────────────────────────────────
  function setLoading(loading: boolean): void {
    if (loading) {
      container.setAttribute('data-checkout-state', isSubmitting ? 'submitting' : 'loading')
      container.setAttribute('aria-busy', 'true')
    } else {
      container.setAttribute('data-checkout-state', isSubmitting ? 'submitting' : 'ready')
      container.setAttribute('aria-busy', isSubmitting ? 'true' : 'false')
    }
    if (progressEl) progressEl.hidden = !loading && !isSubmitting
    if (submitBtn) submitBtn.disabled = loading || isSubmitting
  }

  function showValidationError(message: string): void {
    hideErrors()
    if (errorEl) {
      errorEl.textContent = message
      errorEl.hidden = false
      errorEl.setAttribute('aria-live', 'assertive')
    }
    dispatch('checkout:error', { type: 'validation', message })
  }

  function showServiceError(requestId?: string): void {
    hideErrors()
    if (serviceErrorEl) {
      serviceErrorEl.hidden = false
      serviceErrorEl.setAttribute('aria-live', 'assertive')
      const requestIdEl = serviceErrorEl.querySelector('[data-request-id]')
      if (requestIdEl && requestId) requestIdEl.textContent = requestId
      const contactLink = serviceErrorEl.querySelector<HTMLAnchorElement>('a[href*="mailto"]')
      if (contactLink && requestId) {
        contactLink.href = contactLink.href.replace(/(RequestId:)[^&]*/, `$1${requestId}`)
      }
    } else {
      // Fallback if no service error element exists
      showValidationError(t.serviceError)
    }
    dispatch('checkout:error', { type: 'io', requestId })
  }

  function hideErrors(): void {
    if (errorEl) {
      errorEl.textContent = ''
      errorEl.hidden = true
    }
    if (serviceErrorEl) {
      serviceErrorEl.hidden = true
    }
  }

  function handleError(err: unknown): void {
    // All items unavailable: the server answers CART_EMPTY with the ids (joined ', ') instead of
    // a calculation — remove them from the cart, say which, then the empty-cart path.
    if (err instanceof CheckoutValidationError && err.code === 'CART_EMPTY') {
      const ids = (err.details?.unavailable ?? '').split(', ').filter(Boolean)
      const changes = { ...emptyCartChanges(), removed: removeItems(ids) }
      refreshFromStore()
      showChanges(changes)
      showEmptyCart(changes)
      return
    }
    if (err instanceof CheckoutValidationError) {
      showValidationError(err.message)
      if (err.details) {
        const fieldErrors = Object.entries(err.details).map(([field, msg]) => ({ field, message: msg }))
        form.showErrors(fieldErrors)
      }
    } else if (err instanceof CheckoutIOError) {
      showServiceError(err.requestId)
    } else {
      showValidationError(t.error)
    }
  }

  /** Fill a country select once (`force`: replace its options, e.g. on a mode switch). */
  function populateCountrySelect(select: HTMLSelectElement | null, countries: SupportedCountry[], selected: string, force = false): void {
    if (!select || (!force && select.options.length > 1)) return
    select.innerHTML = ''
    for (const country of countries) {
      const option = document.createElement('option')
      option.value = country.code
      option.textContent = country.title
      option.selected = country.code === selected
      select.appendChild(option)
    }
  }

  function populateCountries(countries: SupportedCountry[], selected: string): void {
    populateCountrySelect(countrySelect, countries, selected)
    populateCountrySelect(billingCountrySelect, countries, selected)
  }

  /**
   * Pickup accepts customers from any country: the tax countries first (as for delivery), then
   * every other ISO country by its localized name.
   */
  function allCountries(taxCountries: SupportedCountry[]): SupportedCountry[] {
    let names: Intl.DisplayNames | null = null
    try { names = new Intl.DisplayNames([locale], { type: 'region' }) } catch { /* code only */ }
    const taxCodes = new Set(taxCountries.map(c => c.code))
    const rest = COUNTRY_CODES
      .filter(code => !taxCodes.has(code))
      .map(code => ({ code, title: names?.of(code) ?? code }))
      .sort((a, b) => a.title.localeCompare(b.title, locale))
    return [...taxCountries, ...rest]
  }

  // ── Delivery or pickup ────────────────────────────────────────────────
  let pickupMode = false
  /** The country the page last switched to pickup for by itself (no delivery there). */
  let autoPickupCountry: string | null = null

  function announce(text: string): void {
    if (!fulfillmentStatusEl) return
    // Clear first so the same text is announced again.
    fulfillmentStatusEl.textContent = ''
    window.setTimeout(() => { fulfillmentStatusEl.textContent = text }, 50)
  }

  /**
   * Switch the page between delivery and pickup: form sections + legend, totals label, wallet
   * sheet options and the country list (pickup: all countries; delivery: the tax countries — a
   * country outside them is cleared and flagged as required).
   */
  function applyMode(pickup: boolean): void {
    if (pickup === pickupMode) return
    pickupMode = pickup
    form.setPickupMode(pickup)
    summary.setShippingLabel(pickup ? t.pickup : t.shipping)
    const taxCountries = lastResponse?.supportedCountries ?? []
    const current = form.getCountry()
    if (pickup) {
      populateCountrySelect(countrySelect, allCountries(taxCountries), current, true)
    } else {
      const known = taxCountries.some(c => c.code === current)
      populateCountrySelect(countrySelect, taxCountries, known ? current : '', true)
      if (!known && countrySelect) {
        // The tax-country list has no empty option; show the "country required" state.
        const none = document.createElement('option')
        none.value = ''
        none.textContent = ''
        none.selected = true
        countrySelect.prepend(none)
        form.markError('shipping.country', t.errorCountry)
      }
    }
  }

  fulfillment?.setOnChange((pickupId) => {
    applyMode(!!pickupId)
    announce(pickupId ? t.pickupSelected : t.deliverySelected)
    expressCheckout?.setPickup(pickupId ?? null)
    const country = form.getCountry() || (pickupId ? lastResponse?.selectedCountry : undefined)
    calculate({ country, shippingMethodId: pickupId ?? shipping.getSelectedId() })
  })

  /** Render the fulfillment choice + delivery methods for a response; `true` = recalculating. */
  function renderShippingChoice(response: CalculateResponse): boolean {
    const fmt = summary.formatPrice.bind(summary)
    const previousPickup = fulfillment?.getPickupId()
    fulfillment?.render(response.shippingMethods, previousPickup, fmt)
    shipping.render(response.shippingMethods, response.selectedShippingMethodId, fmt, t.deliveryUnavailableShort)

    const pickups = response.shippingMethods.filter(m => m.methodType === 'pickup')
    const hasDelivery = response.shippingMethods.some(m => m.methodType === 'delivery')
    // The chosen pickup is gone (unpublished meanwhile) → back to delivery.
    if (pickupMode && !fulfillment?.getPickupId()) applyMode(false)

    // No delivery to this country but a pickup: switch to pickup once per country (choosing
    // "Versand" again for the same country stays there and shows the "not possible" note).
    if (fulfillment && !pickupMode && !hasDelivery && pickups.length > 0
      && autoPickupCountry !== response.selectedCountry) {
      autoPickupCountry = response.selectedCountry
      fulfillment.select(pickups[0]._id)
      applyMode(true)
      announce(t.deliveryUnavailable)
      expressCheckout?.setPickup(pickups[0]._id)
      void calculate({ country: response.selectedCountry, shippingMethodId: pickups[0]._id })
      return true
    }
    expressCheckout?.setPickup(fulfillment?.getPickupId() ?? null)
    return false
  }

  // ── Express checkout (Apple Pay / Google Pay) ─────────────────────────
  let expressCheckout: CheckoutExpress | null = null

  function mountExpressCheckout(initial: CalculateResponse): void {
    if (!expressEl || expressCheckout) return
    expressCheckout = new CheckoutExpress({
      stripe: stripeCheckout,
      container: expressEl,
      returnUrl,
      allowedCountries: initial.supportedCountries.map(c => c.code),
      labels: { shipping: t.shipping, pickup: t.pickup },
      getLatest: () => lastResponse,
      onAddressChange: async (partial) => {
        try {
          return await calculatePayment(apiUrl, cartItems, locale, {
            country: partial.country,
            shippingMethodId: selectedMethodId(),
            appliedCouponCode: getAppliedCouponCode() ?? undefined,
          })
        } catch {
          return null
        }
      },
      onRateChange: async (methodId) => {
        try {
          // Use the express checkout's last address country, not the manual form's.
          const country = expressCheckout?.getLastCountry() || lastResponse?.selectedCountry
          return await calculatePayment(apiUrl, cartItems, locale, {
            country,
            shippingMethodId: methodId,
            appliedCouponCode: getAppliedCouponCode() ?? undefined,
          })
        } catch {
          return null
        }
      },
      onReady: () => {
        expressEl.hidden = false
        if (orDividerEl) orDividerEl.hidden = false
      },
      onError: (message) => showValidationError(message),
      // The sheet changed the Elements amount to its own total; back to the page's.
      onCancel: () => {
        if (lastResponse) stripeCheckout.updateAmount(lastResponse.totals.grandTotal)
      },
      onCreatePayment: async ({ address, email, shippingMethodId, shownCalculation }) => {
        try {
          const response = await createPayment(
            apiUrl,
            cartItems,
            locale,
            { shipping: address, contactEmail: email },
            {
              shippingMethodId,
              orderMetaId,
              appliedCouponCode: getAppliedCouponCode() ?? undefined,
            },
          )
          orderMetaId = response.orderMetaId
          // The cart takes the server's data either way. Pay only if the response is what the
          // wallet sheet showed — else tell the customer on the page. The response is priced for
          // the wallet's address/rate, so recalculate the page instead of rendering it.
          const changes = syncFromResponse(response)
          if (!changes) return { error: changeLabels.intro }
          // Before the reconfirm calculate: a code dropped here (e.g. per-email limit) must be
          // cleared, or that calculate sends it again without an email and gets it back.
          applyCouponState(response)
          if (expressMustReconfirm(shownCalculation, response)) {
            showChanges(changes, { reconfirm: true, focus: true })
            const message = [...changeMessages(changes, changeLabels, summary.formatPrice.bind(summary)), changeLabels.reconfirm].join(' ')
            void calculate(
              { country: form.getCountry() || lastResponse?.selectedCountry, shippingMethodId: selectedMethodId() },
              { keepNotice: true, couponError: response.couponError },
            )
            return { error: message }
          }
          // Order summary for the thanks page (read back after the Stripe redirect).
          saveOrderSnapshot(buildOrderSnapshot({ response, localCart: localCartMap, email, address, shippingMethodId }))
          savePendingPayment(paymentIntentIdFromSecret(response.clientSecret))
          return { clientSecret: response.clientSecret }
        } catch (err) {
          // All items gone: same handling as on the page (other errors keep only the wallet
          // message — their field details belong to the wallet address, not the page form).
          if (err instanceof CheckoutValidationError && err.code === 'CART_EMPTY') handleError(err)
          return { error: err instanceof Error ? err.message : 'Payment creation failed' }
        }
      },
    })
    expressCheckout.mount()
    // The page may already be in pickup mode (auto-switch on the first calculation).
    expressCheckout.setPickup(fulfillment?.getPickupId() ?? null)
  }

  // ── Calculate ─────────────────────────────────────────────────────────
  // Only the latest calculate may write the cart and the page: requests can overlap (country,
  // shipping, debounced quantity, coupon) and arrive out of order.
  let calcSeq = 0

  async function calculate(
    options: { country?: string; shippingMethodId?: string } = {},
    { keepNotice = false, couponError = null as CouponErrorResponse | null } = {},
  ): Promise<void> {
    const seq = ++calcSeq
    setLoading(true)
    hideErrors()
    coupon?.setBusy(true)

    try {
      const response = await calculatePayment(apiUrl, cartItems, locale, {
        ...options,
        appliedCouponCode: getAppliedCouponCode() ?? undefined,
      })
      if (seq !== calcSeq) return

      // Server data wins: remove unavailable items, take prices, capped quantities and bundle
      // contents into the stored cart, and say what changed.
      const changes = syncFromResponse(response)
      if (!changes) return
      if (!keepNotice || hasCartChanges(changes)) showChanges(changes, { reconfirm: keepNotice })
      lastResponse = response

      applyCouponState(response, couponError)

      populateCountries(response.supportedCountries, response.selectedCountry)
      // May switch the mode (and its totals label) — before the totals render.
      const recalculating = renderShippingChoice(response)
      summary.renderItems(response.items, localCartMap)
      summary.renderTotals(response)
      if (recalculating) return

      if (!stripeCheckout.hasPaymentElement()) {
        stripeCheckout.initElements(response.totals.grandTotal, response.currency.toLowerCase(), locale)
        stripeCheckout.mountPaymentElement(paymentMount)
        mountExpressCheckout(response)
      } else {
        stripeCheckout.updateAmount(response.totals.grandTotal)
      }

      dispatch('checkout:calculated', response)
    } catch (err) {
      if (seq === calcSeq) handleError(err)
    } finally {
      if (seq === calcSeq) {
        setLoading(false)
        coupon?.setBusy(false)
      }
    }
  }

  // ── Event handlers ────────────────────────────────────────────────────
  form.setOnCountryChange((country) => {
    calculate({ country, shippingMethodId: selectedMethodId() })
  })

  shipping.setOnSelect((methodId) => {
    const country = form.getCountry() || lastResponse?.selectedCountry
    calculate({ country, shippingMethodId: methodId })
  })

  formEl.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (isSubmitting || !lastResponse) return

    const errors = form.validate()
    if (errors.length > 0) {
      form.showErrors(errors)
      return
    }
    form.clearErrors()

    const elementsResult = await stripeCheckout.submitElements()
    if (elementsResult.error) {
      showValidationError(elementsResult.error.message)
      return
    }

    isSubmitting = true
    submitBtn.disabled = true
    container.setAttribute('data-checkout-state', 'submitting')
    container.setAttribute('aria-busy', 'true')
    if (progressEl) progressEl.hidden = false
    dispatch('checkout:submitting')
    hideErrors()

    try {
      const response = await createPayment(
        apiUrl,
        cartItems,
        locale,
        {
          shipping: form.getShippingAddress(),
          billing: form.getBillingAddress(),
          contactEmail: form.getEmail(),
        },
        {
          shippingMethodId: selectedMethodId(),
          orderMetaId,
          appliedCouponCode: getAppliedCouponCode() ?? undefined,
        },
      )

      orderMetaId = response.orderMetaId

      // Stop before paying when something changed since the customer last saw the order (AT/DE:
      // the final price must be visible before ordering). Checked before the snapshot / pending
      // payment, so a blocked attempt leaves nothing behind; re-submitting updates the same
      // PaymentIntent + orderMeta (orderMetaId kept).
      const changes = syncFromResponse(response)
      if (!changes) return
      if (mustReconfirm(changes, lastResponse.totals.grandTotal, response.totals.grandTotal)) {
        lastResponse = response
        // E.g. the code was dropped by its per-email limit: say why, and drop the stored code.
        applyCouponState(response)
        summary.renderItems(response.items, localCartMap)
        summary.renderTotals(response)
        renderShippingChoice(response)
        stripeCheckout.updateAmount(response.totals.grandTotal)
        showChanges(changes, { reconfirm: true, focus: true })
        return
      }
      summary.renderTotals(response)

      // Order summary for the thanks page (read back after the Stripe redirect).
      saveOrderSnapshot(buildOrderSnapshot({
        response,
        localCart: localCartMap,
        email: form.getEmail(),
        address: form.getShippingAddress(),
        shippingMethodId: selectedMethodId(),
      }))
      savePendingPayment(paymentIntentIdFromSecret(response.clientSecret))

      // On success, confirmPayment redirects to returnUrl — code below only runs on error.
      // Cart is cleared on the order-thanks page (see scripts/order-thanks.ts).
      const confirmResult = await stripeCheckout.confirmPayment(response.clientSecret, returnUrl)
      if (confirmResult.error) {
        showValidationError(confirmResult.error.message)
        isSubmitting = false
        submitBtn.disabled = false
        return
      }
    } catch (err) {
      handleError(err)
    } finally {
      isSubmitting = false
      submitBtn.disabled = false
      container.setAttribute('data-checkout-state', 'ready')
      container.setAttribute('aria-busy', 'false')
      if (progressEl) progressEl.hidden = true
    }
  })

  // ── Initial load ──────────────────────────────────────────────────────
  await calculate()
}
