# The cart drawer keeps the regular price

Status: superseded by [cart-shows-build-prices.md](cart-shows-build-prices.md) (2026-11-30 — the
owner reversed it after weighing the customer view; the price is looked up, not stored)
Date: 2026-11-30

## Context

Since 7.0.0 the build shows unconditional automatic discounts on products (`ResolvedVariant.pricing`:
struck regular price + current price). The cart drawer still shows and sums the regular price
(`CartItem.price` from `addToCartButton`'s `data-price`); the discount appears only as a checkout
totals row. A shop owner found that the cart should show "what it actually costs".

The obvious fix was weighed: pass `pricing.current` (+ `pricing.validTo`) on the add-to-cart button,
store it with the cart line, show it in the drawer and drop it after the last discount day.
`price` would stay the regular price for server validation (`cart-store.ts` `syncCartFromServer`
compares it with `cart-validator`'s Sanity price — a discounted `price` would report every line as
"price changed").

## Decision

The cart drawer keeps the regular price. The cart lives in local storage and can sit there for
days; a build-time price stored with a line can't follow a discount that starts after the item was
added, ends early, or is changed or disabled in the Studio, nor threshold discounts and codes. Only
checkout (server, `evaluateDiscounts`) knows the real price. The regular price is never wrong; a
stale current price would be.

## Consequences

- The drawer can look dearer than checkout, never cheaper. The checkout totals show each discount
  as its own row.
- A drawer with live prices would need a server round trip (a pricing endpoint per cart change) —
  not built; revisit only if a shop needs it.
