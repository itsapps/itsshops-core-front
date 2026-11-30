import { describe, it, expect, vi } from 'vitest'
import {
  applyVinofactVintages, describeVinofactVintages, planVinofactVintages,
  SHOW_NON_VINTAGE_QUERY, VINOFACT_VARIANTS_QUERY,
} from '../lib/vinofact-vintages-run'
import type { VinofactVintage } from '../../data/vinofact'

/** A fake raw-perspective dataset: answers the two plan queries. */
function fakeClient(showNonVintage: boolean | null, variants: any[]) {
  const fetch = vi.fn(async (query: string) => {
    if (query === SHOW_NON_VINTAGE_QUERY) return showNonVintage
    if (query === VINOFACT_VARIANTS_QUERY) return variants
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

const wines = new Map<string, VinofactVintage>([
  ['nv', { year: '2022', nonVintage: true }],
  ['y23', { year: '2023', nonVintage: false }],
  ['none', { year: null, nonVintage: false }],
])
const fetchVintages = vi.fn(async (ids: string[]) =>
  new Map([...wines].filter(([id]) => ids.includes(id))))

const variant = (_id: string, wineId: string, vintage?: string) =>
  ({ _id, _rev: `rev-${_id}`, wineId, vintage, productTitle: 'Brut Rosé' })

describe('planVinofactVintages', () => {
  const variants = [
    variant('a', 'nv', 'NV'),                 // hand-typed → N.V. (switch on) / unset (off)
    variant('drafts.a', 'nv', '2022'),        // draft of the same variant, VinoFact's leftover year
    variant('b', 'y23', '2023'),              // already right
    variant('c', 'y23'),                      // missing → 2023
    variant('d', 'none', '2020'),             // VinoFact has no year → unset
    variant('e', 'gone', '2019'),             // not returned by VinoFact → skipped
  ]

  it('switch on: N.V. for non-vintage wines, drafts included, unknown wines skipped', async () => {
    const { client } = fakeClient(true, variants)
    const plan = await planVinofactVintages(client, { fetchVintages })
    expect(plan.showNonVintage).toBe(true)
    expect(plan.patches.map(p => [p._id, p.from, p.to])).toEqual([
      ['a', 'NV', 'N.V.'],
      ['drafts.a', '2022', 'N.V.'],
      ['c', null, '2023'],
      ['d', '2020', undefined],
    ])
    expect(plan.skipped).toEqual([{ _id: 'e', wineId: 'gone', productTitle: 'Brut Rosé' }])
    expect(fetchVintages).toHaveBeenLastCalledWith(['nv', 'y23', 'none', 'gone'])
  })

  it('switch off (or unset): non-vintage wines lose their vintage', async () => {
    const { client } = fakeClient(null, variants.slice(0, 2))
    const plan = await planVinofactVintages(client, { fetchVintages })
    expect(plan.showNonVintage).toBe(false)
    expect(plan.patches.map(p => [p._id, p.to])).toEqual([['a', undefined], ['drafts.a', undefined]])
  })

  it('is idempotent: nothing to do once applied', async () => {
    const { client } = fakeClient(true, [variant('a', 'nv', 'N.V.'), variant('d', 'none')])
    expect((await planVinofactVintages(client, { fetchVintages })).patches).toEqual([])
  })
})

describe('applyVinofactVintages', () => {
  it('sets or unsets wine.vintage, guarded by the revision, in chunks of 100', async () => {
    const many = Array.from({ length: 101 }, (_, i) => variant(`v${i}`, 'y23', '1999'))
    const { client, ops, commits } = fakeClient(true, [...many, variant('d', 'none', '2020')])
    const plan = await planVinofactVintages(client, { fetchVintages })
    await applyVinofactVintages(client, plan)
    expect(commits).toEqual([100, 2])
    expect(ops[0]).toEqual({ id: 'v0', ifRev: 'rev-v0', set: { 'wine.vintage': '2023' } })
    expect(ops.at(-1)).toEqual({ id: 'd', ifRev: 'rev-d', unset: ['wine.vintage'] })
  })
})

describe('describeVinofactVintages', () => {
  it('lists each change and warns about URLs', async () => {
    const { client } = fakeClient(true, [variant('a', 'nv', 'NV'), variant('e', 'gone')])
    const lines = describeVinofactVintages(await planVinofactVintages(client, { fetchVintages }))
    expect(lines).toContain('   a — Brut Rosé: "NV" → "N.V."')
    expect(lines.join('\n')).toMatch(/new URL/)
    expect(lines.join('\n')).toMatch(/Skipped \(VinoFact returned no wine\): 1/)
  })
})
