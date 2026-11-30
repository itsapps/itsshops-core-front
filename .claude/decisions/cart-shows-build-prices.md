# The cart drawer shows build prices from a static map

Status: accepted
Date: 2026-11-30
Supersedes: [cart-keeps-regular-price.md](cart-keeps-regular-price.md)

## Context

Since 7.0.0 product pages show unconditional automatic discounts (struck regular price + current
price). The cart drawer showed and summed the regular price; the discount appeared only as a
checkout totals row. A customer who added a product at −20 % saw the full price in the cart and
assumed an error.

The superseded ADR rejected storing `pricing.current` with the cart line: a line in local storage
can't follow a discount that starts later, ends early or is changed in the Studio. That still
holds.

## Decision

The current price is **not stored**, it is looked up. Each build writes `/cart-prices.json`
(`cms.cartPrices`, `buildCartPrices`): for every variant with a product-visible discount its
regular price, current price and the discount's end day. The drawer fetches it once per page and
shows `current × quantity` for a line whose stored regular price still matches the entry and whose
end day hasn't passed in the shop's time zone. That is exactly as fresh as the product pages the
customer bought from (the `discount-rebuild` scheduled function rebuilds on boundary days).

Display only: `CartItem.price` stays the regular price (server sync, validation, `getTotal()`),
and checkout is unchanged — its subtotal is the regular sum with each discount as its own row, so
a discounted pre-render would jump *up* when the server answers.

## Consequences

- Drawer "Zwischensumme €80", checkout "Zwischensumme €100 · Aktion −€20" — same grand total; the
  drawer's note says shipping, quantity discounts and codes are calculated at checkout.
- Line total = `current × quantity`; checkout floors a percent over the whole line, so the drawer
  can be up to `quantity − 1` cents dearer than checkout, never cheaper (same rounding as product
  pages).
- An expired entry drops to regular at the shop's midnight even before the boundary rebuild —
  also when another stacked discount still runs (never cheaper than checkout).
- Threshold discounts and codes stay checkout-only. A live pricing endpoint (a function per cart
  change) would be exact but costs invocations and rate limits — revisit only if a shop needs it.
- Draft preview reads the published build's map (draft price edits don't show in the drawer, nor
  in checkout).
