import { addItem, removeItem, updateQuantity, getCart, getCount, getDisplayTotal, refreshUrls } from './cart-store.js'
import { cloneTemplate } from './template-utils.js'
import { fillCartItem } from './cart-item-render.js'
import { syncRows } from './cart-rows.js'
import { cartUrls, displayPrices, loadCartPrices } from './cart-prices.js'
import type { CartPrices } from '../types/data.js'
import { createPriceFormatter, pageFormatLocale } from './price.js'
import { lockInertOutside } from './inert-lock.js'
import { reconcilePendingPayment } from './pending-payment.js'

let cartSidebar: HTMLElement | null = null
let lastCartTrigger: HTMLElement | null = null
let cartLock: { release: () => void } | null = null
let cartItemsEl: HTMLElement | null = null
let cartTotalEl: HTMLElement | null = null
let cartEmptyEl: HTMLElement | null = null
let formatPrice = createPriceFormatter({ locale: 'de', currency: 'EUR' })
let imgWidth = 80
let imgHeight = 80
let priceMap: CartPrices | null = null

function updateCount(): void {
  const count = getCount()
  document.querySelectorAll<HTMLElement>('[data-cart-count]').forEach(el => {
    el.textContent = String(count)
    if ('cartCountHide' in el.dataset) {
      el.style.display = count === 0 ? 'none' : ''
    }
  })
}

/** A drawer row with its buttons wired; handlers read the stored cart, never a captured item. */
function createRow(id: string): HTMLElement | null {
  const el = cloneTemplate('cart-item-template')
  if (!el) return null
  const qty = () => getCart().find(i => i.id === id)?.quantity ?? 0
  el.querySelector('[data-qty-decrease]')?.addEventListener('click', () => updateQuantity(id, qty() - 1))
  el.querySelector('[data-qty-increase]')?.addEventListener('click', () => updateQuantity(id, qty() + 1))
  el.querySelector('[data-cart-remove]')?.addEventListener('click', () => removeItem(id))
  return el
}

/** Keyed update: existing rows are kept (focus stays on −/+), removed lines move focus on. */
function renderItems(): void {
  if (!cartItemsEl) return
  const items = getCart()
  const prices = displayPrices(priceMap, items)

  if (cartEmptyEl) cartEmptyEl.hidden = items.length > 0
  if (cartTotalEl) cartTotalEl.textContent = formatPrice(getDisplayTotal(prices))

  const rows = syncRows(cartItemsEl, items.map(i => i.id), createRow, cartSidebar)
  for (const item of items) {
    const el = rows.get(item.id)
    if (el) fillCartItem(el, item, formatPrice, { width: imgWidth, height: imgHeight }, prices.get(item.id))
  }
}

/** Fetch the build's price map once (`data-cart-prices-url`); re-render when it arrives. */
function startPriceLoad(url: string): void {
  void loadCartPrices(url).then(map => {
    priceMap = map
    if (!map) return
    // Lines link to the page they were added on — a slug or the page language may have changed.
    refreshUrls(cartUrls(map, document.documentElement.lang))
    renderItems()
  })
}

function setCartTogglesExpanded(expanded: boolean): void {
  document.querySelectorAll<HTMLElement>('[data-cart-toggle]').forEach(btn => {
    btn.setAttribute('aria-expanded', String(expanded))
  })
}

function openCart(): void {
  if (!cartSidebar) return
  // Clears the cart if a payment that never reached the thanks page completed (re-renders via cart:updated).
  void reconcilePendingPayment()
  cartSidebar.classList.add('is-open')
  cartSidebar.setAttribute('aria-hidden', 'false')
  cartSidebar.removeAttribute('inert')
  const overlay = document.querySelector<HTMLElement>('[data-cart-overlay]')
  overlay?.classList.add('is-visible')
  setCartTogglesExpanded(true)
  const keep: HTMLElement[] = [cartSidebar]
  if (overlay) keep.push(overlay)
  if (lastCartTrigger) keep.push(lastCartTrigger)
  cartLock = lockInertOutside(keep)
  cartSidebar.focus()
}

function closeCart(): void {
  if (!cartSidebar) return
  cartSidebar.classList.remove('is-open')
  cartSidebar.setAttribute('aria-hidden', 'true')
  cartSidebar.setAttribute('inert', '')
  document.querySelector('[data-cart-overlay]')?.classList.remove('is-visible')
  setCartTogglesExpanded(false)
  cartLock?.release()
  cartLock = null
  lastCartTrigger?.focus()
}

export function initCart(): void {
  cartSidebar = document.getElementById('cart-sidebar')
  if (!cartSidebar) return

  cartItemsEl = cartSidebar.querySelector('[data-cart-items]')
  cartTotalEl = cartSidebar.querySelector('[data-cart-total]')
  cartEmptyEl = cartSidebar.querySelector('[data-cart-empty]')

  formatPrice   = createPriceFormatter({
    locale: pageFormatLocale() || 'de',
    currency: cartSidebar.dataset.currency || 'EUR',
    currencyLabel: cartSidebar.dataset.currencyLabel || undefined,
  })
  imgWidth      = parseInt(cartSidebar.dataset.cartImageWidth || '80', 10)
  imgHeight     = parseInt(cartSidebar.dataset.cartImageHeight || '80', 10)

  updateCount()
  renderItems()

  const pricesUrl = cartSidebar.dataset.cartPricesUrl
  let pricesStarted = false
  const maybeLoadPrices = () => {
    if (!pricesUrl || pricesStarted || getCart().length === 0) return
    pricesStarted = true
    startPriceLoad(pricesUrl)
  }
  maybeLoadPrices()

  document.querySelectorAll<HTMLButtonElement>('[data-cart-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      lastCartTrigger = btn
      cartSidebar?.classList.contains('is-open') ? closeCart() : openCart()
    })
  })

  cartSidebar.querySelector('[data-cart-close]')?.addEventListener('click', closeCart)

  document.querySelector('[data-cart-overlay]')?.addEventListener('click', closeCart)

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && cartSidebar?.classList.contains('is-open')) closeCart()
  })

  // Standalone qty controls (on product pages, not inside cart sidebar)
  document.querySelectorAll<HTMLElement>('[data-qty-control]').forEach(ctrl => {
    // Skip controls inside the cart sidebar — those are handled above
    if (cartSidebar?.contains(ctrl)) return

    const valueEl = ctrl.querySelector<HTMLElement>('[data-qty-value]')
    if (!valueEl) return
    const decreaseBtn = ctrl.querySelector<HTMLButtonElement>('[data-qty-decrease]')
    const increaseBtn = ctrl.querySelector<HTMLButtonElement>('[data-qty-increase]')
    const tDecrease = ctrl.dataset.tDecrease ?? 'Decrease quantity'
    const tIncrease = ctrl.dataset.tIncrease ?? 'Increase quantity'
    const tQuantity = ctrl.dataset.tQuantity ?? 'Quantity'

    const actionsEl = ctrl.closest('[data-product-actions], .product-card__actions')
    const addBtn = actionsEl?.querySelector<HTMLButtonElement>('[data-add-to-cart]')
    const addBtnBaseLabel = addBtn?.getAttribute('aria-label') ?? ''
    const ariaTemplate = addBtn?.dataset.ariaAddTemplate ?? ''
    const productTitle = addBtn?.dataset.title ?? ''

    function updateQty(newVal: number): void {
      valueEl!.textContent = String(newVal)
      if (decreaseBtn) {
        decreaseBtn.disabled = newVal <= 1
        decreaseBtn.setAttribute('aria-label', `${tDecrease}, ${tQuantity}: ${newVal}`)
      }
      if (increaseBtn) {
        increaseBtn.setAttribute('aria-label', `${tIncrease}, ${tQuantity}: ${newVal}`)
      }
      if (addBtn && ariaTemplate) {
        addBtn.setAttribute('aria-label', newVal > 1
          ? ariaTemplate.replace('{qty}', String(newVal)).replace('{title}', productTitle)
          : addBtnBaseLabel)
      }
    }

    decreaseBtn?.addEventListener('click', () => {
      const n = parseInt(valueEl.textContent || '1', 10)
      if (n > 1) updateQty(n - 1)
    })
    increaseBtn?.addEventListener('click', () => {
      const n = parseInt(valueEl.textContent || '1', 10)
      updateQty(n + 1)
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-add-to-cart]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id       = btn.dataset.productId
      const title    = btn.dataset.title
      const subtitle = btn.dataset.subtitle
      const price    = Number(btn.dataset.price)
      const imageUrl = btn.dataset.image ?? ''
      const url      = btn.dataset.url ?? '#'
      const bundleKey = btn.dataset.bundleKey

      if (!id || !title || !price) return

      const actionsEl = btn.closest('[data-product-actions], .product-card__actions')
      const qtyEl     = actionsEl?.querySelector<HTMLElement>('[data-qty-value]')
      const qty        = qtyEl ? Math.max(1, parseInt(qtyEl.textContent || '1', 10)) : 1

      addItem({ id, title, subtitle, price, imageUrl, url, ...(bundleKey && { bundleKey }) }, qty)
      lastCartTrigger = btn

      if (qtyEl) qtyEl.textContent = '1'

      const originalText = btn.textContent
      const originalAriaLabel = btn.getAttribute('aria-label')
      const addedText = btn.dataset.addedToCart
      const ariaTemplate = btn.dataset.ariaAddTemplate ?? ''
      const ariaAdded = ariaTemplate
        ? ariaTemplate.replace('{qty}', String(qty)).replace('{title}', title)
        : addedText ?? ''
      btn.classList.add('is-added')
      if (addedText) {
        btn.setAttribute('aria-live', 'assertive')
        btn.textContent = addedText
        if (ariaAdded) btn.setAttribute('aria-label', ariaAdded)
      }
      setTimeout(() => {
        btn.classList.remove('is-added')
        if (addedText) {
          btn.removeAttribute('aria-live')
          btn.textContent = originalText
          if (originalAriaLabel) btn.setAttribute('aria-label', originalAriaLabel)
        }
      }, 2000)

      openCart()
    })
  })

  document.addEventListener('cart:updated', () => {
    updateCount()
    renderItems()
    maybeLoadPrices()
  })
}
