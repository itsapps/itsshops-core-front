import isoCountries from 'i18n-iso-countries'
import { describe, expect, it } from 'vitest'

import { allCountries, COUNTRY_CODES, isCountryCode } from '../countries.js'

describe('COUNTRY_CODES', () => {
  it('equals the i18n-iso-countries alpha-2 list', () => {
    expect([...COUNTRY_CODES].sort()).toEqual(Object.keys(isoCountries.getAlpha2Codes()).sort())
  })
  it('isCountryCode', () => {
    expect(isCountryCode('CH')).toBe(true)
    expect(isCountryCode('ch')).toBe(false)
    expect(isCountryCode('XX')).toBe(false)
    expect(isCountryCode(undefined)).toBe(false)
  })
})

describe('allCountries', () => {
  const tax = [{ code: 'AT', title: 'Österreich' }, { code: 'DE', title: 'Deutschland' }]

  it('lists the tax countries first, in their order and with their titles', () => {
    const list = allCountries(tax, 'de')
    expect(list.slice(0, 2)).toEqual(tax)
  })

  it('then every other country once, sorted by its localized name', () => {
    const list = allCountries(tax, 'de')
    const codes = list.map(c => c.code)
    expect(new Set(codes).size).toBe(codes.length)
    expect([...codes].sort()).toEqual([...COUNTRY_CODES].sort())
    const rest = list.slice(2)
    const sorted = [...rest].sort((a, b) => a.title.localeCompare(b.title, 'de'))
    expect(rest).toEqual(sorted)
    expect(rest.find(c => c.code === 'CH')?.title).toBe('Schweiz')
  })
})
