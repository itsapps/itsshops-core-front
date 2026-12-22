// Mailgun over `fetch` (POST /v3/{domain}/messages, multipart form). MAILGUN_API_KEY and
// MAILGUN_DOMAIN are read on send. Defaults to the EU region; set MAILGUN_USE_EU_REGION_URL to
// "false" for the US region.
import { postMail, requireEnv, toList, type SendMailParams, type SendMailResult } from './email'

const EU_BASE_URL = 'https://api.eu.mailgun.net'
const US_BASE_URL = 'https://api.mailgun.net'

/** Unset → EU; set → EU only for "true" (as `services.mailgunEu` in the build config). */
function baseUrl(): string {
  const flag = process.env.MAILGUN_USE_EU_REGION_URL
  return flag === undefined || flag === 'true' ? EU_BASE_URL : US_BASE_URL
}

export async function sendMail(params: SendMailParams): Promise<SendMailResult> {
  const [apiKey, domain] = requireEnv('MAILGUN_API_KEY', 'MAILGUN_DOMAIN')

  const form = new FormData()
  form.append('from', params.from)
  for (const to of toList(params.to)) form.append('to', to)
  for (const bcc of params.bcc ? toList(params.bcc) : []) form.append('bcc', bcc)
  form.append('subject', params.subject)
  form.append('text', params.text)
  if (params.html) form.append('html', params.html)
  // Mailgun sets headers via `h:`-prefixed fields.
  if (params.replyTo) form.append('h:Reply-To', params.replyTo)
  for (const [name, value] of Object.entries(params.headers ?? {})) form.append(`h:${name}`, value)
  if (params.attachment) {
    const { data, contentType, filename } = params.attachment
    // Copy a Buffer into a plain Uint8Array: Blob's types reject a Buffer that may sit on a SharedArrayBuffer.
    const part = typeof data === 'string' ? data : new Uint8Array(data)
    form.append('attachment', new Blob([part], { type: contentType }), filename)
  }

  const auth = Buffer.from(`api:${apiKey}`).toString('base64')
  const result = await postMail('Mailgun', `${baseUrl()}/v3/${encodeURIComponent(domain)}/messages`, {
    headers: { Authorization: `Basic ${auth}` },
    body: form,
    signal: params.signal,
  })
  return { id: typeof result.id === 'string' ? result.id : undefined }
}
