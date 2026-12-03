# One derived varietal text (`wine.varietalSummary`), not a per-template decision

Status: accepted
Date: 2026-12-03 (core-front 7.5.0)

## Context

VinoFact's dated API added `cuvee: Boolean!` — the winery marked the wine as a blend. Cards and
cart subtitles showed the varietal names (`varietals | map('name') | join(', ')`), each template
deciding on its own. A Cuvée should read "Cuvée" there, also when VinoFact lists no varietals for
it. If each template (card, cart subtitle filter, …) handled `cuvee` itself, they would drift
apart — and the cart subtitle is frozen at add-to-cart and travels into the order, the mails and
the invoice, so card and order must say the same.

## Decision

- Core derives one short text, `wine.varietalSummary` (`string | null`), in the data layer
  (`wineVarietalSummary`, `src/data/resolve/variants.ts`): `cuvee === true` → translated
  `product.wine.cuvee` ("Cuvée"); else the locale-resolved varietal names joined with ", ";
  else `null`. Always set on a resolved wine, from whichever of `cuvee` / `varietals` the shop
  fetches.
- Templates and subtitle filters print `varietalSummary` instead of building their own text.
- `wine.varietals` stays the full list: the product page lists the grapes, the varietal filter
  keeps a Cuvée under its grapes.

## Consequences

- Later cases (e.g. "Gemischter Satz", an editor override text in Sanity) change only the
  derivation, not every template.
- A shop that wants "Cuvée" must add `cuvee` to `vinofact.fields`; without it the summary is the
  varietal list, as before.
- Carts filled before a shop switches its subtitle to `varietalSummary` keep their old subtitle.
- Tests: `src/data/__tests__/vinofact.test.ts`.
