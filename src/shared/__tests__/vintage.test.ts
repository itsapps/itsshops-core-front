import { stegaEncodeSourceMap } from '@sanity/client/stega'
import { describe, expect, it } from 'vitest'

import { compareVintage, vintageFromVinofact } from '../vintage.js'

describe('compareVintage', () => {
  it('years desc, then N.V., then other text, then empty', () => {
    const values = ['N.V.', null, '2021', 'Cuvée', '', '2023', undefined, 'Alt', '2022']
    expect([...values].sort(compareVintage)).toEqual([
      '2023',
      '2022',
      '2021',
      'N.V.',
      'Alt',
      'Cuvée',
      null,
      '',
      undefined,
    ])
  })
  it('compares numerically, not as text', () => {
    expect(['999', '2020'].sort(compareVintage)).toEqual(['2020', '999'])
  })
  it('cleans stega-encoded values', () => {
    const encoded = (stegaEncodeSourceMap(
      { vintage: '2023' },
      { documents: [{ _id: 'v1', _type: 'productVariant' }], paths: ["$['vintage']"], mappings: { "$['vintage']": { type: 'value', source: { type: 'documentValue', document: 0, path: 0 } } } } as never,
      { enabled: true, studioUrl: 'https://studio.example', filter: () => true },
    ) as { vintage: string }).vintage
    expect(encoded).not.toBe('2023')
    expect(['N.V.', encoded, '2024'].sort(compareVintage)).toEqual(['2024', encoded, 'N.V.'])
  })
})

describe('vintageFromVinofact', () => {
  it('follows the switch for N.V. wines, ignores their leftover year', () => {
    expect(vintageFromVinofact({ year: '2022', nonVintage: true }, { showNonVintage: true })).toBe('N.V.')
    expect(vintageFromVinofact({ year: '2022', nonVintage: true }, { showNonVintage: false })).toBeUndefined()
  })
  it('a year stays the year; no year stays unset', () => {
    expect(vintageFromVinofact({ year: '2023', nonVintage: false }, { showNonVintage: false })).toBe('2023')
    expect(vintageFromVinofact({ year: null, nonVintage: false }, { showNonVintage: true })).toBeUndefined()
  })
})
