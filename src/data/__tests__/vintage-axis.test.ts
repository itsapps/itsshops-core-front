import { describe, it, expect } from 'vitest'
import { buildFilterGroups, type FilterAccumulator } from '../resolve/filters'
import { resolveVariants } from '../resolve/variants'

const ctx = {
  locale: 'de', defaultLocale: 'de', units: { volume: 'ml' },
  resolveString: (x: unknown) => (typeof x === 'string' ? x : ''),
  resolveInherited: () => '',
  resolveLocaleAltImage: () => null, resolveSeo: () => ({}), translate: (k: string) => k,
}

describe('vintages with "N.V."', () => {
  it('the vintage axis lists years newest first, then N.V., each with its own target', () => {
    const raw = ['2022', 'N.V.', '2023'].map((vintage, i) => ({
      _id: `v${i}`, productId: 'p', status: 'active', kind: 'wine', price: 1500, wine: { vintage, volume: 750 },
    }))
    const products = new Map<string, any>([['p', { _id: 'p', kind: 'wine', title: [{ language: 'de', value: 'Brut' }] }]])
    const acc: FilterAccumulator = new Map()
    const resolved = resolveVariants(raw, products, ctx as never, { de: { product: 'produkt' } } as never,
      new Map(), new Map([['p', raw]]), new Map(), undefined, acc)

    const axis = resolved.find(r => r._id === 'v0')!.variantAxes.find(a => a.key === 'vintage')!
    expect(axis.options.map(o => o.label)).toEqual(['2023', '2022', 'N.V.'])
    const urls = axis.options.map(o => o.url)
    expect(new Set(urls).size).toBe(3)
    expect(urls.every(Boolean)).toBe(true)
    expect(axis.options.find(o => o.selected)!.label).toBe('2022')

    // Filter values: same order
    const vintages = buildFilterGroups(acc).find(g => g.key === 'vintage')!
    expect(vintages.values.map(v => v.value)).toEqual(['2023', '2022', 'N.V.'])
  })
})
