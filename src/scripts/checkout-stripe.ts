import type { Stripe, StripeElements, StripeExpressCheckoutElement, StripeExpressCheckoutElementOptions } from '@stripe/stripe-js'

/** A name + address in Stripe's shape (billing details / PaymentIntent shipping). */
export type StripeContact = {
  name: string
  phone?: string
  address: {
    line1: string
    line2?: string
    city: string
    country: string
    postal_code: string
    state?: string
  }
}

export class CheckoutStripe {
  private stripe: Stripe
  private elements: StripeElements | null = null
  private paymentElementMounted = false

  constructor(stripe: Stripe) {
    this.stripe = stripe
  }

  initElements(amount: number, currency: string, locale: string): void {
    this.elements = this.stripe.elements({
      mode: 'payment',
      amount,
      currency,
      locale: locale as any,
    })
  }

  getElements(): StripeElements | null {
    return this.elements
  }

  hasPaymentElement(): boolean {
    return this.paymentElementMounted
  }

  mountPaymentElement(container: HTMLElement): void {
    if (!this.elements || this.paymentElementMounted) return
    const paymentElement = this.elements.create('payment')
    paymentElement.mount(container)
    this.paymentElementMounted = true
  }

  createExpressCheckoutElement(options: StripeExpressCheckoutElementOptions): StripeExpressCheckoutElement | null {
    if (!this.elements) return null
    return this.elements.create('expressCheckout', options)
  }

  updateAmount(amount: number): void {
    this.elements?.update({ amount })
  }

  async submitElements(): Promise<{ error?: { message: string } }> {
    if (!this.elements) return { error: { message: 'Payment not initialized' } }
    const result = await this.elements.submit()
    return result.error ? { error: { message: result.error.message ?? 'Payment validation failed' } } : {}
  }

  async confirmPayment(clientSecret: string, returnUrl: string): Promise<{ error?: { message: string } }> {
    if (!this.elements) return { error: { message: 'Payment not initialized' } }
    const result = await this.stripe.confirmPayment({
      elements: this.elements,
      clientSecret,
      confirmParams: { return_url: returnUrl },
    })
    return result.error ? { error: { message: result.error.message ?? 'Payment failed' } } : {}
  }

  /**
   * Confirm with explicit billing details and shipping. Used by express checkout
   * where Stripe Elements does not collect address fields itself — we pass
   * the addresses harvested from the express element (Apple Pay, Google Pay).
   * `billing` becomes the payment method's billing details; `shipping` (delivery only) the
   * PaymentIntent's delivery address — pickup passes none.
   */
  async confirmPaymentWithDetails(
    clientSecret: string,
    returnUrl: string,
    { email, billing, shipping }: { email: string; billing: StripeContact; shipping?: StripeContact },
  ): Promise<{ error?: { message: string } }> {
    if (!this.elements) return { error: { message: 'Payment not initialized' } }
    const result = await this.stripe.confirmPayment({
      elements: this.elements,
      clientSecret,
      confirmParams: {
        return_url: returnUrl,
        payment_method_data: {
          billing_details: {
            email,
            name: billing.name,
            ...(billing.phone && { phone: billing.phone }),
            address: billing.address,
          },
        },
        ...(shipping && {
          shipping: {
            name: shipping.name,
            ...(shipping.phone && { phone: shipping.phone }),
            address: shipping.address,
          },
        }),
      },
    })
    return result.error ? { error: { message: result.error.message ?? 'Payment failed' } } : {}
  }
}
