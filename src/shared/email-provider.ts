/**
 * Email providers core can send through (`EMAIL_PROVIDER`). Shared by the functions' mail facade
 * (`netlify/services/email.ts`) and the build (privacy policy), so the default can't drift.
 */
export const EMAIL_PROVIDERS = ['resend', 'brevo', 'mailgun'] as const

export type EmailProvider = (typeof EMAIL_PROVIDERS)[number]

export const DEFAULT_EMAIL_PROVIDER: EmailProvider = 'resend'

/** `EMAIL_PROVIDER` value → provider; `undefined` for an unknown value. Unset → default. */
export function parseEmailProvider(value: string | undefined): EmailProvider | undefined {
  if (!value) return DEFAULT_EMAIL_PROVIDER
  return (EMAIL_PROVIDERS as readonly string[]).includes(value) ? (value as EmailProvider) : undefined
}
