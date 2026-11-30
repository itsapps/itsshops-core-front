// Refreshes `wine.vintage` of VinoFact wine variants from VinoFact (`itsshops sanity
// vinofact-vintages`): VinoFact's `year` / `nonVintage` + the shop's published
// `shopSettings.showNonVintage`, through the same rule core-back's Studio writes with
// (`shared/vintage.ts` `vintageFromVinofact`). The field is read-only in the Studio for VinoFact
// wines, so this is also the only way to fix drafts and release versions: all of them are read
// (raw perspective). Plans first, then writes; idempotent.
import { vintageFromVinofact } from '../../shared/vintage'
import type { VinofactVintage } from '../../data/vinofact'
import type { MigrationClient } from './discount-migration-run'

export interface VintagePatch {
  _id: string
  _rev: string
  productTitle: string | null
  wineId: string
  from: string | null
  /** `undefined` = unset. */
  to: string | undefined
}

export interface VinofactVintagesPlan {
  showNonVintage: boolean
  patches: VintagePatch[]
  /** Variants whose VinoFact wine VinoFact didn't return (deleted/unpublished there): left alone. */
  skipped: { _id: string; wineId: string; productTitle: string | null }[]
  /** Variants checked in total. */
  checked: number
}

type VariantRow = {
  _id: string
  _rev: string
  wineId: string
  vintage?: string | null
  productTitle?: string | null
}

export const SHOW_NON_VINTAGE_QUERY =
  '*[_type == "shopSettings" && !(_id in path("drafts.**")) && !(_id in path("versions.**"))][0].showNonVintage == true'

export const VINOFACT_VARIANTS_QUERY = `*[_type == "productVariant" && defined(wine.vinofactWineId)]{
  _id, _rev, "wineId": wine.vinofactWineId, "vintage": wine.vintage,
  "productTitle": coalesce(product->cmsTitle, product->title[0].value)
} | order(_id asc)`

export async function planVinofactVintages(
  client: Pick<MigrationClient, 'fetch'>,
  { fetchVintages }: { fetchVintages: (ids: string[]) => Promise<Map<string, VinofactVintage>> },
): Promise<VinofactVintagesPlan> {
  const showNonVintage = (await client.fetch<boolean | null>(SHOW_NON_VINTAGE_QUERY)) === true
  const variants = await client.fetch<VariantRow[]>(VINOFACT_VARIANTS_QUERY)
  const ids = [...new Set(variants.map(v => String(v.wineId)))]
  const wines = await fetchVintages(ids)

  const patches: VintagePatch[] = []
  const skipped: VinofactVintagesPlan['skipped'] = []
  for (const v of variants) {
    const productTitle = v.productTitle ?? null
    const wine = wines.get(String(v.wineId))
    if (!wine) {
      skipped.push({ _id: v._id, wineId: String(v.wineId), productTitle })
      continue
    }
    const to = vintageFromVinofact(wine, { showNonVintage })
    const from = v.vintage ?? null
    if ((from ?? undefined) === to) continue
    patches.push({ _id: v._id, _rev: v._rev, productTitle, wineId: String(v.wineId), from, to })
  }
  return { showNonVintage, patches, skipped, checked: variants.length }
}

const CHUNK = 100

/**
 * Writes the plan in transactions of ≤ 100 patches, each guarded by `ifRevisionId` — a variant
 * edited since the plan fails its transaction instead of being overwritten; a re-run picks it up.
 */
export async function applyVinofactVintages(client: MigrationClient, plan: VinofactVintagesPlan): Promise<void> {
  for (let i = 0; i < plan.patches.length; i += CHUNK) {
    const tx = client.transaction()
    for (const patch of plan.patches.slice(i, i + CHUNK)) {
      tx.patch(patch._id, p => {
        const guarded = p.ifRevisionId(patch._rev)
        return patch.to === undefined ? guarded.unset(['wine.vintage']) : guarded.set({ 'wine.vintage': patch.to })
      })
    }
    await tx.commit()
  }
}

/** Human-readable summary of a plan (dry run and before the confirmation). */
export function describeVinofactVintages(plan: VinofactVintagesPlan): string[] {
  const show = (v: string | null | undefined) => (v ? `"${v}"` : '(none)')
  const lines = [
    `Non-vintage wines as "N.V." (shopSettings.showNonVintage, published): ${plan.showNonVintage ? 'on' : 'off'}`,
    `VinoFact wine variants checked: ${plan.checked} (published, drafts, release versions)`,
    `Vintages to change: ${plan.patches.length}`,
  ]
  for (const p of plan.patches) {
    lines.push(`   ${p._id} — ${p.productTitle ?? '(no product title)'}: ${show(p.from)} → ${show(p.to)}`)
  }
  if (plan.patches.length > 0) {
    lines.push('   Note: the vintage is part of the variant URL — each change gives that variant a new URL (no redirects are added).')
  }
  if (plan.skipped.length > 0) {
    lines.push(`Skipped (VinoFact returned no wine): ${plan.skipped.length}`)
    for (const s of plan.skipped) {
      lines.push(`   ${s._id} — ${s.productTitle ?? '(no product title)'}: VinoFact wine ${s.wineId}`)
    }
  }
  return lines
}
