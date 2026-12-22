// Resend over `fetch` (POST /emails) — the same JSON keys the Resend SDK sends. RESEND_API_KEY is
// read on send.
import { postMail, requireEnv, toBase64, type SendMailParams, type SendMailResult } from './email'

const RESEND_URL = 'https://api.resend.com/emails'

export async function sendMail(params: SendMailParams): Promise<SendMailResult> {
  const [apiKey] = requireEnv('RESEND_API_KEY')

  const body = {
    from: params.from,
    to: params.to,
    ...(params.bcc && { bcc: params.bcc }),
    ...(params.replyTo && { reply_to: params.replyTo }),
    subject: params.subject,
    text: params.text,
    ...(params.html && { html: params.html }),
    ...(params.headers && { headers: params.headers }),
    ...(params.attachment && {
      attachments: [{
        filename: params.attachment.filename,
        content: toBase64(params.attachment.data),
        content_type: params.attachment.contentType,
      }],
    }),
  }

  const result = await postMail('Resend', RESEND_URL, {
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: params.signal,
  })
  return { id: typeof result.id === 'string' ? result.id : undefined }
}
