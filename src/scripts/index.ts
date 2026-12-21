import { initMenu } from './menu.js'
import { initAgeGate } from './age-gate.js'

console.groupCollapsed(
  '%c🍺 Site Credits',
  'display:block;padding:0.125em 4em;font-family:courier;font-size:24px;font-weight:bold;line-height:2;text-transform:uppercase;background:black;color:white;'
)
console.log(
  '%cDesign and Development by Thomas Heingärtner\nhttps://www.itsapps.at',
  'display:block;font-family:courier;font-size:19px;font-weight:bold;line-height:1;'
)
console.groupEnd()

initAgeGate()
initMenu()

if (document.querySelector('[data-consent]')) {
  import('./consent.js').then(m => m.initConsent())
}

if (document.querySelector('[data-click-to-load]')) {
  import('./click-to-load.js').then(m => m.initClickToLoad())
}

if (document.querySelector('[data-theme-toggle]')) {
  import('./theme-toggle.js').then(m => m.initThemeToggle())
}

if (document.querySelector('[data-submenu-toggle]')) {
  import('./submenu.js').then(m => m.initSubmenus())
}

if (document.querySelector('[data-carousel]')) {
  import('./carousel.js').then(m => m.initCarousels())
}

if (document.querySelector('[data-product-list]')) {
  import('./product-filter.js').then(m => m.initProductFilter())
}

if (document.querySelector('[data-gallery]')) {
  import('./gallery.js').then(m => m.initGallery())
}

if (document.querySelector('[data-variant-select]')) {
  import('./variant-select.js').then(m => m.initVariantSelect())
}

if (document.getElementById('cart-sidebar')) {
  import('./cart-ui.js').then(m => m.initCart())
}

if (document.querySelector('[data-checkout]')) {
  import('./checkout.js').then(m => m.initCheckout())
}

if (document.querySelector('[data-order-thanks]')) {
  import('./order-thanks.js').then(m => m.initOrderThanks())
}

if (document.querySelector('[data-user-register]')) {
  import('./user-register.js').then(m => m.initUserRegister())
}

if (document.querySelector('[data-user-login]')) {
  import('./user-login.js').then(m => m.initUserLogin())
}

if (document.querySelector('[data-user-confirm]')) {
  import('./user-confirm.js').then(m => m.initUserConfirm())
}

if (document.querySelector('[data-user-recover]')) {
  import('./user-recover.js').then(m => m.initUserRecover())
}

if (document.querySelector('[data-user-reset]')) {
  import('./user-reset.js').then(m => m.initUserReset())
}

if (document.querySelector('[data-newsletter-dialog]')) {
  import('./newsletter-dialog.js').then(m => m.initNewsletterDialog())
}

if (document.querySelector('[data-newsletter-subscribe]')) {
  import('./newsletter-subscribe.js').then(m => m.initNewsletterSubscribe())
}

if (document.querySelector('[data-newsletter-confirm]')) {
  import('./newsletter-action.js').then(m => m.initNewsletterConfirm())
}

if (document.querySelector('[data-newsletter-unsubscribe]')) {
  import('./newsletter-action.js').then(m => m.initNewsletterUnsubscribe())
}

if (document.querySelector('[data-order-withdraw]')) {
  import('./order-withdraw.js').then(m => m.initOrderWithdraw())
}

if (document.querySelector('[data-search]')) {
  import('./search.js').then(m => m.init())
}

// Lightbox gallery — load the viewer (incl. Embla) only when a gallery is opened.
if (document.querySelector('[data-gallery-open]')) {
  document.addEventListener('click', (e) => {
    const trigger = (e.target as HTMLElement)?.closest?.<HTMLElement>('[data-gallery-open]')
    if (!trigger) return
    e.preventDefault()
    import('./lightbox.js').then(m => m.open(trigger))
  })
}
