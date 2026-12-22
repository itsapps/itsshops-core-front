import { describe, expect, it } from 'vitest'

import { resolveConfig } from '../config'

process.env.SANITY_PROJECT_ID ??= 'test'
process.env.SANITY_DATASET ??= 'test'

describe('schemaOrg.organizationType', () => {
  it('defaults to Organization', () => {
    expect(resolveConfig({}).schemaOrg).toEqual({ organizationType: 'Organization' })
    expect(resolveConfig({ schemaOrg: {} }).schemaOrg).toEqual({ organizationType: 'Organization' })
  })

  it('takes the configured type', () => {
    expect(resolveConfig({ schemaOrg: { organizationType: 'Winery' } }).schemaOrg.organizationType).toBe('Winery')
  })
})
