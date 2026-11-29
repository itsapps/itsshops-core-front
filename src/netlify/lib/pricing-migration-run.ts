// Runs the pricing migration against one dataset (`itsshops sanity migrate-pricing`, core-front 7
// / core-back 8): (1) discount periods datetime → date (the shop day in `SHOP_TIMEZONE`), (2) the
// compare-at price removed (product/variant field, selector criterion on discounts and the shop
// exclusions). Plans first, then writes; published, `drafts.*` and `versions.*` alike (only
// fields are rewritten/unset). Idempotent: a second run finds nothing to do.
import { toShopDay } from '../../shared/dates'
import type { MigrationClient } from './discount-migration-run'

export interface PricingPatch {
  _id: string
  _type: string
  _rev: string
  set: Record<string, string>
  unset: string[]
  /** Human-readable, one per change. */
  changes: string[]
}

export interface PricingMigrationPlan {
  patches: PricingPatch[]
  timeZone: string
}

type DiscountRow = {
  _id: string; _type: string; _rev: string
  validFrom?: string | null; validTo?: string | null
  include?: boolean; exclude?: boolean
}
type DocRow = { _id: string; _type: string; _rev: string }
type SettingsRow = DocRow & { include?: boolean; exclude?: boolean }

const hasTime = (v: string | null | undefined): v is string => typeof v === 'string' && v.includes('T')

export async function planPricingMigration(
  client: Pick<MigrationClient, 'fetch'>,
  options: { timeZone: string },
): Promise<PricingMigrationPlan> {
  const { timeZone } = options
  const byId = new Map<string, PricingPatch>()
  const patchFor = (row: DocRow) => {
    let patch = byId.get(row._id)
    if (!patch) {
      patch = { _id: row._id, _type: row._type, _rev: row._rev, set: {}, unset: [], changes: [] }
      byId.set(row._id, patch)
    }
    return patch
  }

  const discounts = await client.fetch<DiscountRow[]>(
    `*[_type == "discount" && (defined(validFrom) || defined(validTo)
      || defined(appliesTo.include.hasCompareAtPrice) || defined(appliesTo.exclude.hasCompareAtPrice))]{
      _id, _type, _rev, validFrom, validTo,
      "include": defined(appliesTo.include.hasCompareAtPrice),
      "exclude": defined(appliesTo.exclude.hasCompareAtPrice)
    }`,
  )
  for (const d of discounts) {
    for (const field of ['validFrom', 'validTo'] as const) {
      const value = d[field]
      if (!hasTime(value)) continue
      const day = toShopDay(value, timeZone)
      const patch = patchFor(d)
      patch.set[field] = day
      patch.changes.push(`${field} ${value} → ${day}`)
    }
    if (d.include) { const p = patchFor(d); p.unset.push('appliesTo.include.hasCompareAtPrice'); p.changes.push('unset appliesTo.include.hasCompareAtPrice') }
    if (d.exclude) { const p = patchFor(d); p.unset.push('appliesTo.exclude.hasCompareAtPrice'); p.changes.push('unset appliesTo.exclude.hasCompareAtPrice') }
  }

  const priced = await client.fetch<DocRow[]>(
    `*[_type in ["product", "productVariant"] && defined(compareAtPrice)]{ _id, _type, _rev }`,
  )
  for (const doc of priced) {
    const p = patchFor(doc)
    p.unset.push('compareAtPrice')
    p.changes.push('unset compareAtPrice')
  }

  const settings = await client.fetch<SettingsRow[]>(
    `*[_type == "shopSettings" && (defined(discountExclusions.include.hasCompareAtPrice)
      || defined(discountExclusions.exclude.hasCompareAtPrice))]{
      _id, _type, _rev,
      "include": defined(discountExclusions.include.hasCompareAtPrice),
      "exclude": defined(discountExclusions.exclude.hasCompareAtPrice)
    }`,
  )
  for (const s of settings) {
    if (s.include) { const p = patchFor(s); p.unset.push('discountExclusions.include.hasCompareAtPrice'); p.changes.push('unset discountExclusions.include.hasCompareAtPrice') }
    if (s.exclude) { const p = patchFor(s); p.unset.push('discountExclusions.exclude.hasCompareAtPrice'); p.changes.push('unset discountExclusions.exclude.hasCompareAtPrice') }
  }

  return { patches: [...byId.values()], timeZone }
}

const CHUNK = 100

/**
 * Writes the plan in transactions of ≤ 100 patches, each guarded by `ifRevisionId` — a document
 * edited since the plan fails its transaction instead of being overwritten; a re-run picks it up.
 */
export async function applyPricingMigration(client: MigrationClient, plan: PricingMigrationPlan): Promise<void> {
  for (let i = 0; i < plan.patches.length; i += CHUNK) {
    const tx = client.transaction()
    for (const patch of plan.patches.slice(i, i + CHUNK)) {
      tx.patch(patch._id, p => {
        let built = p.ifRevisionId(patch._rev)
        if (Object.keys(patch.set).length > 0) built = built.set(patch.set)
        if (patch.unset.length > 0) built = built.unset(patch.unset)
        return built
      })
    }
    await tx.commit()
  }
}

/** Human-readable summary of a plan (dry run and before the confirmation). */
export function describePricingMigration(plan: PricingMigrationPlan): string[] {
  const dates = plan.patches.filter(p => p._type === 'discount' && Object.keys(p.set).length > 0).length
  const lines = [
    `Time zone: ${plan.timeZone}`,
    `1. Discount periods datetime → date: ${dates} discount(s)`,
    `2. Compare-at price removed: ${plan.patches.filter(p => p.unset.length > 0).length} document(s)`,
  ]
  for (const p of plan.patches) {
    lines.push(`   ${p._type} ${p._id}`)
    for (const c of p.changes) lines.push(`     ${c}`)
  }
  return lines
}
