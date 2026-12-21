import { describe, it, expect } from 'vitest'
import { resolveSettings } from '../resolve/settings.js'

// Only the fields resolveSettings touches for these tests; the rest of the context is unused here.
const ctx = { resolveString: (v: unknown) => (typeof v === 'string' ? v : ''), resolveBaseImage: () => null } as any
const raw = { _id: 'settings', gtmId: 'GTM-ABC', gtmMarketing: true, gtmAuth: 'a', gtmPreview: 'env-3' }

describe('settings: GTM fields behind features.analytics', () => {
  it('drops every GTM value without the flag', () => {
    const s = resolveSettings(raw, ctx)
    expect(s).toMatchObject({ gtmId: null, gtmMarketing: false, gtmEnvironment: null })
  })

  it('keeps them with the flag; an environment needs both values', () => {
    expect(resolveSettings(raw, ctx, undefined, true)).toMatchObject({
      gtmId: 'GTM-ABC', gtmMarketing: true, gtmEnvironment: { auth: 'a', preview: 'env-3' },
    })
    expect(resolveSettings({ ...raw, gtmPreview: undefined }, ctx, undefined, true).gtmEnvironment).toBeNull()
  })

  it('never reports marketing without a container id', () => {
    expect(resolveSettings({ ...raw, gtmId: undefined }, ctx, undefined, true).gtmMarketing).toBe(false)
  })
})
