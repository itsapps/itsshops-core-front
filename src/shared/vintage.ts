import { stegaClean } from '@sanity/client/stega'

/**
 * Wine vintages (`wine.vintage`, a string): a year, the literal "N.V." (non-vintage wine, same in
 * every locale), rarely other hand-typed text, or nothing.
 */

/** The vintage text of a non-vintage wine. */
export const NON_VINTAGE = 'N.V.'

/** 0 = a year, 1 = "N.V.", 2 = other text, 3 = empty. */
function rank(v: string): number {
  if (!v) return 3
  if (/^\d+$/.test(v)) return 0
  if (v === NON_VINTAGE) return 1
  return 2
}

/**
 * Sort order for vintages: years newest first, then "N.V.", then any other non-empty text
 * (alphabetical), then empty/null last. Stega-cleaned first (preview builds encode `wine.vintage`).
 */
export function compareVintage(a: unknown, b: unknown): number {
  const av = a == null ? '' : String(stegaClean(a)).trim()
  const bv = b == null ? '' : String(stegaClean(b)).trim()
  const ra = rank(av)
  const rb = rank(bv)
  if (ra !== rb) return ra - rb
  if (ra === 0) return Number(bv) - Number(av)
  if (ra === 2) return av.localeCompare(bv)
  return 0
}

/**
 * What a VinoFact wine's vintage becomes in `wine.vintage` (`undefined` = unset). A copy of
 * core-back's `utils/vintage.ts` — keep both in step. `nonVintage` beats `year` (VinoFact defaults
 * `year` to 2022); `showNonVintage` is the shop's `shopSettings.showNonVintage`.
 */
export function vintageFromVinofact(
  wine: { year: string | null; nonVintage?: boolean },
  { showNonVintage }: { showNonVintage: boolean },
): string | undefined {
  if (wine.nonVintage) return showNonVintage ? NON_VINTAGE : undefined
  return wine.year || undefined
}
