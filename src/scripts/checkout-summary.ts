import type { CartItem } from './cart-store.js'
import type { CalculateResponse, ValidatedCartItemResponse } from '../shared/checkout-api.js'
import { cloneTemplate, fillSlot } from './template-utils.js'
import { fillCartItem } from './cart-item-render.js'
import { focusAfterRemoval, syncRows } from './cart-rows.js'
import { createPriceFormatter } from './price.js'
import { renderSubtotal, renderTotals, type TotalsLabels } from './order-totals.js'

const ITEM_TEMPLATE = 'checkout-item-template'
const TOTALS_ROW_TEMPLATE = 'checkout-totals-row-template'

export type SummaryLabels = TotalsLabels & {
  available: string
}

export type SummaryEvents = {
  onQuantityChange: (variantId: string, quantity: number) => void
  onRemove: (variantId: string) => void
}

export class CheckoutSummary {
  private itemsContainer: HTMLElement
  private totalsContainer: HTMLElement
  private format: (cents: number) => string
  private labels: SummaryLabels
  private events: SummaryEvents | null = null
  /** Per row: what its −/+ handlers work from (set on every render — the server may cap the
   *  quantity or change the price; a reused row must not keep a stale value). */
  private rowState = new Map<string, { qty: number; unitPrice: number }>()

  constructor(
    itemsContainer: HTMLElement,
    totalsContainer: HTMLElement,
    locale: string,
    currency: string,
    currencyLabel?: string,
    labels?: SummaryLabels,
  ) {
    this.itemsContainer = itemsContainer
    this.totalsContainer = totalsContainer
    this.format = createPriceFormatter({ locale, currency, currencyLabel })
    this.labels = labels ?? {
      subtotal: 'Subtotal',
      shipping: 'Shipping',
      total: 'Total',
      vat: 'VAT',
      vatExempt: 'VAT exempt',
      available: 'available',
    }
  }

  /** The totals' shipping row label ("Versand" / "Abholung"); used by the next `renderTotals`. */
  setShippingLabel(label: string): void {
    this.labels = { ...this.labels, shipping: label }
  }

  setEvents(events: SummaryEvents): void {
    this.events = events
  }

  formatPrice(cents: number): string {
    return this.format(cents)
  }

  /** Keyed update of the item rows (focus stays on −/+ across renders); events bound once per row. */
  private syncItemRows(ids: string[]): Map<string, HTMLElement> {
    const rows = syncRows(this.itemsContainer, ids, id => {
      const el = cloneTemplate(ITEM_TEMPLATE)
      if (el) this.bindItemEvents(el, id)
      return el
    }, null)
    for (const id of this.rowState.keys()) if (!rows.has(id)) this.rowState.delete(id)
    return rows
  }

  renderCartItems(cart: CartItem[]): void {
    const rows = this.syncItemRows(cart.map(i => i.id))

    for (const item of cart) {
      const el = rows.get(item.id)
      if (!el) continue
      this.rowState.set(item.id, { qty: item.quantity, unitPrice: item.price })
      fillCartItem(el, item, this.format)
      setStockNote(el, null)
    }

    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
    renderSubtotal(this.totalsContainer, subtotal, this.labels, this.format, TOTALS_ROW_TEMPLATE)
  }

  renderItems(items: ValidatedCartItemResponse[], localCart: Map<string, CartItem>): void {
    const rows = this.syncItemRows(items.map(i => i.variantId))

    for (const item of items) {
      const el = rows.get(item.variantId)
      if (!el) continue
      this.rowState.set(item.variantId, { qty: item.quantity, unitPrice: item.price })

      // Prefer the local cart's display strings (consistent with product page + cart sidebar).
      // Fall back to the server's title/subtitle only if the local entry is missing.
      const local = localCart.get(item.variantId)
      fillCartItem(el, {
        title: local?.title ?? item.title,
        subtitle: local?.subtitle ?? item.subtitle ?? undefined,
        imageUrl: local?.imageUrl ?? item.imageUrl ?? '',
        url: local?.url ?? '#',
        price: item.price,
        quantity: item.quantity,
      }, this.format)

      setStockNote(el, item.requestedQuantity !== item.quantity
        ? `(${item.quantity} ${this.labels.available})`
        : null)
    }
  }

  private bindItemEvents(el: HTMLElement, variantId: string): void {
    const qtyValue = el.querySelector<HTMLElement>('[data-qty-value]')
    const priceEl = el.querySelector<HTMLElement>('[data-slot="price"]')

    const change = (delta: number) => {
      const state = this.rowState.get(variantId)
      if (!state) return
      if (delta < 0 && state.qty <= 1) return
      state.qty += delta
      if (qtyValue) qtyValue.textContent = String(state.qty)
      if (priceEl) priceEl.textContent = this.format(state.unitPrice * state.qty)
      this.events?.onQuantityChange(variantId, state.qty)
    }

    el.querySelector('[data-qty-decrease]')?.addEventListener('click', () => change(-1))
    el.querySelector('[data-qty-increase]')?.addEventListener('click', () => change(1))

    el.querySelector('[data-cart-remove]')?.addEventListener('click', () => {
      focusAfterRemoval(el, null)
      el.remove()
      this.rowState.delete(variantId)
      this.events?.onRemove(variantId)
    })
  }

  renderTotals(data: CalculateResponse): void {
    renderTotals(this.totalsContainer, data, this.labels, this.format, TOTALS_ROW_TEMPLATE)
  }
}

/** Show the "only N available" note, or hide and clear it (a reused row may still show one). */
function setStockNote(el: HTMLElement, text: string | null): void {
  if (text) {
    fillSlot(el, 'stock-note', text)
    return
  }
  const note = el.querySelector<HTMLElement>('[data-slot="stock-note"]')
  if (note) {
    note.hidden = true
    note.textContent = ''
  }
}
