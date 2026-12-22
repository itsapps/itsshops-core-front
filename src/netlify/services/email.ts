/**
 * Provider-agnostic email facade.
 *
 * Delegates to the service named by EMAIL_PROVIDER (or by `params.provider`, for one call).
 * Supported values: 'resend' (default), 'brevo', 'mailgun'.
 *
 * Every provider calls its REST endpoint with the platform `fetch` — no SDKs: core sends exactly
 * one kind of request per provider, and tsup inlines every module (`splitting: false`), so an SDK
 * would be loaded on every cold start whatever the provider. Keys are read on the first send, not
 * at import (`check:functions` loads every function without env).
 *
 * All other email code should import sendMail from here, not from the
 * individual provider files.
 */
import { EMAIL_PROVIDERS, parseEmailProvider, type EmailProvider } from '../../shared/email-provider'

export type EmailAttachment = {
  filename: string
  /** File content; a string is raw content, not base64. */
  data: Buffer | string
  contentType: string
}

export type SendMailParams = {
  /** `Name <address>` or a bare address. */
  from: string
  to: string | string[]
  bcc?: string | string[]
  /** Reply-To address (e.g. the customer, on the shop's new-order mail). */
  replyTo?: string
  subject: string
  text: string
  html?: string
  attachment?: EmailAttachment
  /** Extra SMTP headers, e.g. `List-Unsubscribe`. */
  headers?: Record<string, string>
  /** Provider for this mail only; set → `EMAIL_PROVIDER` isn't read. Its API key must be set. */
  provider?: EmailProvider
  /** Cancels the request, e.g. `AbortSignal.timeout(8000)`; without one a send has no time limit. */
  signal?: AbortSignal
}

export type SendMailResult = { id?: string }

export async function sendMail(params: SendMailParams): Promise<SendMailResult> {
  const provider = params.provider ?? parseEmailProvider(process.env.EMAIL_PROVIDER)

  switch (provider) {
    case 'resend': {
      const { sendMail: send } = await import('./resend')
      return send(params)
    }
    case 'brevo': {
      const { sendMail: send } = await import('./brevo')
      return send(params)
    }
    case 'mailgun': {
      const { sendMail: send } = await import('./mailgun')
      return send(params)
    }
    default: {
      const supported = EMAIL_PROVIDERS.map((p) => `"${p}"`).join(', ')
      throw new Error(`Unknown EMAIL_PROVIDER "${process.env.EMAIL_PROVIDER}". Supported: ${supported}`)
    }
  }
}

// ─── Helpers for the providers ───

export type ParsedAddress = { name?: string; email: string }

/** `a@b`, `Name <a@b>` or `"Shop, Inc." <a@b>` → `{ name?, email }` (quotes stripped). */
export function parseAddress(address: string): ParsedAddress {
  const match = address.trim().match(/^(.*?)\s*<([^<>]+)>$/)
  if (!match) return { email: address.trim() }
  const name = match[1].trim().replace(/^"(.*)"$/, '$1').replace(/\\"/g, '"').trim()
  const email = match[2].trim()
  return name ? { name, email } : { email }
}

export function toList(value: string | string[]): string[] {
  return Array.isArray(value) ? value : [value]
}

/** File content → base64; a string is raw content (as the SDKs treated it). */
export function toBase64(data: Buffer | string): string {
  return Buffer.from(data).toString('base64')
}

/**
 * POST to a provider and return its parsed JSON body. Throws `<Provider> error: <cause>` when the
 * request fails (DNS, reset) and `<Provider> error <status>: <message>` on a non-2xx response —
 * `message` from the JSON body if it parses (all three providers put it there), else the start of
 * the text.
 */
export async function postMail(provider: string, url: string, init: RequestInit): Promise<Record<string, unknown>> {
  const headers = new Headers(init.headers)
  headers.set('User-Agent', 'itsshops-core-front')

  let response: Response
  try {
    response = await fetch(url, { ...init, method: 'POST', headers })
  } catch (err) {
    const cause = err instanceof Error ? (err.cause instanceof Error ? err.cause.message : err.message) : String(err)
    throw new Error(`${provider} error: ${cause}`, { cause: err })
  }

  const body = await response.text()
  const json = parseJson(body)
  if (!response.ok) {
    const message = typeof json?.message === 'string' ? json.message : body.slice(0, 200)
    throw new Error(`${provider} error ${response.status}: ${message}`)
  }
  return json ?? {}
}

function parseJson(text: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(text)
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined
  } catch {
    return undefined
  }
}

export function requireEnv(...names: string[]): string[] {
  const values = names.map((name) => process.env[name])
  if (values.some((v) => !v)) throw new Error(`${names.join(' and ')} must be set`)
  return values as string[]
}
