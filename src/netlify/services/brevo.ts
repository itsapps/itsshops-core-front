// Brevo transactional mail over `fetch` (POST /v3/smtp/email). Brevo wants addresses as
// `{ email, name? }` objects. `htmlContent` + `textContent` together give a multipart/alternative
// mail (tested 2026-12); `textContent` alone comes out as HTML only — Brevo wraps it. Custom
// headers are passed on as given, except `List-Unsubscribe`: only with an https link in it, otherwise
// Brevo puts in its own unsubscribe link (2026-12). One endpoint worldwide (data in the
// EU). BREVO_API_KEY is read on send.
import { parseAddress, postMail, requireEnv, toBase64, toList, type SendMailParams, type SendMailResult } from './email'

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email'
/** Brevo rejects longer sender names. */
const MAX_NAME_LENGTH = 70

export async function sendMail(params: SendMailParams): Promise<SendMailResult> {
  const [apiKey] = requireEnv('BREVO_API_KEY')
  const sender = parseAddress(params.from)
  if (sender.name) sender.name = sender.name.slice(0, MAX_NAME_LENGTH)

  const body = {
    sender,
    to: toList(params.to).map(parseAddress),
    ...(params.bcc && { bcc: toList(params.bcc).map(parseAddress) }),
    ...(params.replyTo && { replyTo: parseAddress(params.replyTo) }),
    subject: params.subject,
    ...(params.html && { htmlContent: params.html }),
    textContent: params.text,
    ...(params.headers && { headers: params.headers }),
    ...(params.attachment && {
      attachment: [{ name: params.attachment.filename, content: toBase64(params.attachment.data) }],
    }),
  }

  const result = await postMail('Brevo', BREVO_URL, {
    headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
    signal: params.signal,
  })
  return { id: typeof result.messageId === 'string' ? result.messageId : undefined }
}
