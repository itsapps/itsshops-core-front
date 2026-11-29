import { describe, it, expect, vi } from 'vitest'
import { applyPricingMigration, describePricingMigration, planPricingMigration } from '../lib/pricing-migration-run'

const TZ = 'Europe/Vienna'

/** A fake raw-perspective dataset: answers the three plan queries from `docs`. */
function fakeClient(docs: any[]) {
  const fetch = vi.fn(async (query: string) => {
    if (query.includes('_type == "discount"')) {
      return docs.filter(d => d._type === 'discount' && (d.validFrom || d.validTo
        || d.appliesTo?.include?.hasCompareAtPrice != null || d.appliesTo?.exclude?.hasCompareAtPrice != null))
        .map(d => ({
          _id: d._id, _type: d._type, _rev: d._rev, validFrom: d.validFrom ?? null, validTo: d.validTo ?? null,
          include: d.appliesTo?.include?.hasCompareAtPrice != null, exclude: d.appliesTo?.exclude?.hasCompareAtPrice != null,
        }))
    }
    if (query.includes('compareAtPrice)]')) {
      return docs.filter(d => ['product', 'productVariant'].includes(d._type) && d.compareAtPrice != null)
        .map(d => ({ _id: d._id, _type: d._type, _rev: d._rev }))
    }
    if (query.includes('_type == "shopSettings"')) {
      return docs.filter(d => d._type === 'shopSettings' && (d.discountExclusions?.include?.hasCompareAtPrice != null
        || d.discountExclusions?.exclude?.hasCompareAtPrice != null))
        .map(d => ({
          _id: d._id, _type: d._type, _rev: d._rev,
          include: d.discountExclusions?.include?.hasCompareAtPrice != null, exclude: d.discountExclusions?.exclude?.hasCompareAtPrice != null,
        }))
    }
    throw new Error(`unexpected query ${query}`)
  })
  const ops: { id: string; ifRev?: string; set?: Record<string, unknown>; unset?: string[] }[] = []
  const commits: number[] = []
  const transaction = () => {
    const batch: typeof ops = []
    const tx = {
      patch(id: string, build: (p: any) => any) {
        const op: (typeof ops)[number] = { id }
        const p = {
          ifRevisionId(rev: string) { op.ifRev = rev; return p },
          set(attrs: Record<string, unknown>) { op.set = attrs; return p },
          unset(paths: string[]) { op.unset = paths; return p },
        }
        build(p)
        batch.push(op)
        return tx
      },
      async commit() { ops.push(...batch); commits.push(batch.length) },
    }
    return tx
  }
  return { client: { fetch, transaction } as any, ops, commits }
}

describe('pricing migration', () => {
  const dataset = [
    { _id: 'code', _type: 'discount', _rev: 'r1', validFrom: '2026-10-21T22:00:00Z', validTo: '2026-11-30T22:59:00.000Z' },
    { _id: 'drafts.dated', _type: 'discount', _rev: 'r2', validFrom: '2026-12-01', appliesTo: { include: { hasCompareAtPrice: true } } },
    { _id: 'plain', _type: 'discount', _rev: 'r3', validTo: '2026-12-24' },
    { _id: 'p1', _type: 'product', _rev: 'r4', compareAtPrice: 2000 },
    { _id: 'versions.rel.v1', _type: 'productVariant', _rev: 'r5', compareAtPrice: 1800 },
    { _id: 'v2', _type: 'productVariant', _rev: 'r6' },
    { _id: 'shopSettings', _type: 'shopSettings', _rev: 'r7', discountExclusions: { include: { hasCompareAtPrice: false } } },
  ]

  it('plans date rewrites (shop day) and compare-at unsets, drafts + versions included', async () => {
    const { client } = fakeClient(dataset)
    const plan = await planPricingMigration(client, { timeZone: TZ })
    const byId = Object.fromEntries(plan.patches.map(p => [p._id, p]))
    expect(Object.keys(byId).sort()).toEqual(['code', 'drafts.dated', 'p1', 'shopSettings', 'versions.rel.v1'])
    expect(byId.code.set).toEqual({ validFrom: '2026-10-22', validTo: '2026-11-30' })
    expect(byId['drafts.dated']).toMatchObject({ set: {}, unset: ['appliesTo.include.hasCompareAtPrice'] })
    expect(byId.p1.unset).toEqual(['compareAtPrice'])
    expect(byId['versions.rel.v1'].unset).toEqual(['compareAtPrice'])
    expect(byId.shopSettings.unset).toEqual(['discountExclusions.include.hasCompareAtPrice'])
    expect(describePricingMigration(plan).join('\n')).toContain('validFrom 2026-10-21T22:00:00Z → 2026-10-22')
  })

  it('applies with ifRevisionId; second run on the migrated data → nothing to do', async () => {
    const { client, ops } = fakeClient(dataset)
    const plan = await planPricingMigration(client, { timeZone: TZ })
    await applyPricingMigration(client, plan)
    expect(ops.find(o => o.id === 'code')).toEqual({ id: 'code', ifRev: 'r1', set: { validFrom: '2026-10-22', validTo: '2026-11-30' } })
    expect(ops.every(o => o.ifRev)).toBe(true)

    const migrated = dataset.map(d => {
      const op = ops.find(o => o.id === d._id)
      if (!op) return d
      const copy: any = structuredClone({ ...d, ...op.set })
      for (const path of op.unset ?? []) {
        const keys = path.split('.')
        const last = keys.pop()!
        const parent = keys.reduce((o, k) => o?.[k], copy)
        if (parent) delete parent[last]
      }
      return copy
    })
    const again = await planPricingMigration(fakeClient(migrated).client, { timeZone: TZ })
    expect(again.patches).toEqual([])
  })

  it('chunks of 100 patches per transaction', async () => {
    const many = Array.from({ length: 205 }, (_, i) => ({ _id: `v${i}`, _type: 'productVariant', _rev: 'r', compareAtPrice: 1 }))
    const { client, commits } = fakeClient(many)
    await applyPricingMigration(client, await planPricingMigration(client, { timeZone: TZ }))
    expect(commits).toEqual([100, 100, 5])
  })
})
