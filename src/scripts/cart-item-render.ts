import type { CartItem } from './cart-store.js'
import { fillSlot, fillImageSlot, fillLinkSlot } from './template-utils.js'

/** The display fields of a cart line — what an item row (cart, checkout, order thanks) shows. */
export type CartItemDisplay = Pick<CartItem, 'title' | 'subtitle' | 'imageUrl' | 'url' | 'price' | 'quantity'>

/**
 * Fill a row cloned from a `cartItem` macro template (`macros/cart.njk`): image, title link,
 * subtitle, line price and quantity. Button wiring (editable rows) stays with the caller.
 * Safe to call again on a reused row (every slot is set or reset).
 *
 * `currentUnitPrice` (cart drawer, from `/cart-prices.json`): when below `item.price`, the line
 * shows the struck regular line total and the current one; otherwise the regular line total.
 */
export function fillCartItem(
  el: HTMLElement,
  item: CartItemDisplay,
  formatPrice: (cents: number) => string,
  image?: { width?: number; height?: number },
  currentUnitPrice?: number,
): void {
  fillImageSlot(el, 'image', item.imageUrl, image?.width, image?.height)
  fillLinkSlot(el, 'title', item.title, item.url)
  if (item.subtitle) fillSlot(el, 'subtitle', item.subtitle)
  else {
    const subtitle = el.querySelector<HTMLElement>('[data-slot="subtitle"]')
    if (subtitle) subtitle.hidden = true
  }

  const discounted = currentUnitPrice !== undefined && currentUnitPrice < item.price
  const regularEl = el.querySelector<HTMLElement>('[data-cart-price-regular]')
  const nowEl = el.querySelector<HTMLElement>('[data-cart-price-now]')
  if (regularEl) regularEl.hidden = !discounted
  if (nowEl) nowEl.hidden = !discounted
  if (discounted) fillSlot(el, 'regular-price', formatPrice(item.price * item.quantity))
  fillSlot(el, 'price', formatPrice((discounted ? currentUnitPrice : item.price) * item.quantity))

  const qtyValue = el.querySelector<HTMLElement>('[data-qty-value]')
  if (qtyValue) qtyValue.textContent = String(item.quantity)
}
