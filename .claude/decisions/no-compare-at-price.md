# No compare-at price — a struck price only comes from a running discount

Status: accepted
Date: 2026-11-29

## Context

Products had two ways to say "reduced": a hand-typed compare-at ("was") price on product/variant
(`compareAtPrice`, no period, no name, no link to the discount pipeline, plus a discount selector
criterion "has compare-at price") and, since 6.0.0, automatic discounts — which were invisible on
products (the customer saw them only in the cart). No shop used the compare-at price. Customer
overrides rebuilt the price markup by hand, doubling or dropping parts.

## Decision

- The compare-at price is **removed completely** (field, criterion, inheritance hints, resolver,
  checkout, macro branch; data via `itsshops sanity migrate-pricing`).
- The struck price is **only ever the regular price while an automatic discount applies**:
  unconditional automatic items/order discounts show as the price (`ResolvedVariant.pricing`,
  `applyBuildPriceDiscounts`), threshold ones as a hint on the product page; codes never.
- `ResolvedVariant.price` stays the regular price — the cart, checkout, wc-api and the order are
  untouched (the cart would otherwise report every discounted line as "price changed").
- One display in core (struck regular price + discount name); the macros expose every value, so a
  shop builds its own look in an override — no config switch until two shops want the same
  alternative. Overrides never print price values themselves.
- Discount periods are **date-only** (whole days in `SHOP_TIMEZONE`); a daily scheduled function
  (`discount-rebuild`) rebuilds on boundary days. An Edge Function for hour-exact promotions is a
  later extension.

Why: a reduction announcement in AT/DE (PrAG §9a / Omnibus directive) needs a real period and a
real reference; a free-typed "was" price invites a claim nobody can back. A discount has a name,
a period and the same arithmetic as checkout. Omnibus (reference = lowest price of the last 30
days) is not implemented — decided after legal advice, in a later plan.

## Consequences

- The build shows a discount until the rebuild after midnight is done (≤ ~1 h 10 in summer);
  checkout drops it at 00:00. Accepted, no checkout grace.
- Shown unit price rounds per unit; at qty n the cart is at most n−1 cents cheaper, never dearer.
- schema.org `price` = the current price, `priceValidUntil` only from an applied discount's end
  day (real data, ADR `schema-org-merchant-listings.md`).
- A customer override reading `product.compareAtPrice` switches to `product.pricing`
  (CHANGELOG 7.0.0).
