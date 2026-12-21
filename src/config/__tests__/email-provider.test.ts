import { afterEach, describe, expect, it, vi } from 'vitest'

import { resolveConfig } from '../config'

function emailProvider(value: string | undefined) {
  vi.stubEnv('SANITY_PROJECT_ID', 'test')
  vi.stubEnv('SANITY_DATASET', 'production')
  vi.stubEnv('EMAIL_PROVIDER', value)
  return resolveConfig({}).services.emailProvider
}

describe('services.emailProvider (EMAIL_PROVIDER, for the privacy policy)', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('unset or unknown → resend (the functions default)', () => {
    expect(emailProvider(undefined)).toBe('resend')
    expect(emailProvider('sendgrid')).toBe('resend')
  })

  it.each(['resend', 'brevo', 'mailgun'])('%s → %s', (value) => {
    expect(emailProvider(value)).toBe(value)
  })
})
