import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { SendMailParams } from '../email'

const pdf = Buffer.from('%PDF-1.7 test')

const full: SendMailParams = {
  from: 'Weingut Muster <shop@example.com>',
  to: ['a@example.com', 'b@example.com'],
  bcc: 'archiv@example.com',
  replyTo: 'kunde@example.com',
  subject: 'Bestellung 1001',
  text: 'Text part',
  html: '<p>HTML part</p>',
  headers: { 'List-Unsubscribe': '<https://shop.example/unsubscribe>' },
  attachment: { filename: 'rechnung-1001.pdf', data: pdf, contentType: 'application/pdf' },
}
const minimal: SendMailParams = { from: 'shop@example.com', to: 'a@example.com', subject: 'Hi', text: 'Text only' }

let fetchMock: ReturnType<typeof vi.fn>

function respond(body: unknown, status = 200) {
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }))
}
function call() {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
  return { url, init, headers: new Headers(init.headers) }
}
function jsonBody() {
  return JSON.parse(call().init.body as string)
}

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('brevo', () => {
  beforeEach(() => vi.stubEnv('BREVO_API_KEY', 'xkeysib-test'))

  it('sends the full mail as Brevo objects', async () => {
    respond({ messageId: '<abc@smtp-relay.mailin.fr>' }, 201)
    const { sendMail } = await import('../brevo')
    await expect(sendMail(full)).resolves.toEqual({ id: '<abc@smtp-relay.mailin.fr>' })

    const { url, init, headers } = call()
    expect(url).toBe('https://api.brevo.com/v3/smtp/email')
    expect(init.method).toBe('POST')
    expect(headers.get('api-key')).toBe('xkeysib-test')
    expect(headers.get('content-type')).toBe('application/json')
    expect(headers.get('accept')).toBe('application/json')
    expect(jsonBody()).toEqual({
      sender: { name: 'Weingut Muster', email: 'shop@example.com' },
      to: [{ email: 'a@example.com' }, { email: 'b@example.com' }],
      bcc: [{ email: 'archiv@example.com' }],
      replyTo: { email: 'kunde@example.com' },
      subject: 'Bestellung 1001',
      htmlContent: '<p>HTML part</p>',
      textContent: 'Text part',
      headers: { 'List-Unsubscribe': '<https://shop.example/unsubscribe>' },
      attachment: [{ name: 'rechnung-1001.pdf', content: pdf.toString('base64') }],
    })
  })

  it('text only → textContent only; no empty bcc/replyTo/headers/attachment', async () => {
    respond({ messageId: 'm' }, 201)
    const { sendMail } = await import('../brevo')
    await sendMail(minimal)
    expect(jsonBody()).toEqual({
      sender: { email: 'shop@example.com' },
      to: [{ email: 'a@example.com' }],
      subject: 'Hi',
      textContent: 'Text only',
    })
  })

  it('cuts the sender name to 70 chars', async () => {
    respond({ messageId: 'm' }, 201)
    const { sendMail } = await import('../brevo')
    await sendMail({ ...minimal, from: `${'x'.repeat(80)} <shop@example.com>` })
    expect(jsonBody().sender.name).toHaveLength(70)
  })

  it('throws on an error response', async () => {
    respond({ code: 'unauthorized', message: 'Key not found' }, 401)
    const { sendMail } = await import('../brevo')
    await expect(sendMail(minimal)).rejects.toThrow('Brevo error 401: Key not found')
  })

  it('missing key throws on send, not on import', async () => {
    vi.stubEnv('BREVO_API_KEY', '')
    const { sendMail } = await import('../brevo')
    await expect(sendMail(minimal)).rejects.toThrow('BREVO_API_KEY must be set')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('resend', () => {
  beforeEach(() => vi.stubEnv('RESEND_API_KEY', 're_test'))

  it('sends the SDK wire format with a base64 attachment', async () => {
    respond({ id: 'resend-id' })
    const { sendMail } = await import('../resend')
    await expect(sendMail(full)).resolves.toEqual({ id: 'resend-id' })

    const { url, headers } = call()
    expect(url).toBe('https://api.resend.com/emails')
    expect(headers.get('authorization')).toBe('Bearer re_test')
    expect(headers.get('content-type')).toBe('application/json')
    expect(jsonBody()).toEqual({
      from: 'Weingut Muster <shop@example.com>',
      to: ['a@example.com', 'b@example.com'],
      bcc: 'archiv@example.com',
      reply_to: 'kunde@example.com',
      subject: 'Bestellung 1001',
      text: 'Text part',
      html: '<p>HTML part</p>',
      headers: { 'List-Unsubscribe': '<https://shop.example/unsubscribe>' },
      attachments: [{ filename: 'rechnung-1001.pdf', content: pdf.toString('base64'), content_type: 'application/pdf' }],
    })
  })

  it('leaves unset keys out', async () => {
    respond({ id: 'r' })
    const { sendMail } = await import('../resend')
    await sendMail(minimal)
    expect(jsonBody()).toEqual({ from: 'shop@example.com', to: 'a@example.com', subject: 'Hi', text: 'Text only' })
  })

  it('throws on an error response', async () => {
    respond({ name: 'validation_error', message: 'The `from` field is invalid.', statusCode: 422 }, 422)
    const { sendMail } = await import('../resend')
    await expect(sendMail(minimal)).rejects.toThrow('Resend error 422: The `from` field is invalid.')
  })

  it('missing key throws on send, not on import', async () => {
    vi.stubEnv('RESEND_API_KEY', '')
    const { sendMail } = await import('../resend')
    await expect(sendMail(minimal)).rejects.toThrow('RESEND_API_KEY must be set')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('mailgun', () => {
  beforeEach(() => {
    vi.stubEnv('MAILGUN_API_KEY', 'mg-key')
    vi.stubEnv('MAILGUN_DOMAIN', 'mg.example.com')
  })

  it('sends a multipart form with h: headers and a Blob attachment', async () => {
    respond({ id: '<mg-id@mg.example.com>', message: 'Queued. Thank you.' })
    const { sendMail } = await import('../mailgun')
    await expect(sendMail(full)).resolves.toEqual({ id: '<mg-id@mg.example.com>' })

    const { url, init, headers } = call()
    expect(url).toBe('https://api.eu.mailgun.net/v3/mg.example.com/messages')
    expect(headers.get('authorization')).toBe(`Basic ${Buffer.from('api:mg-key').toString('base64')}`)
    const form = init.body as FormData
    expect(form).toBeInstanceOf(FormData)
    expect(form.get('from')).toBe('Weingut Muster <shop@example.com>')
    expect(form.getAll('to')).toEqual(['a@example.com', 'b@example.com'])
    expect(form.getAll('bcc')).toEqual(['archiv@example.com'])
    expect(form.get('subject')).toBe('Bestellung 1001')
    expect(form.get('text')).toBe('Text part')
    expect(form.get('html')).toBe('<p>HTML part</p>')
    expect(form.get('h:Reply-To')).toBe('kunde@example.com')
    expect(form.get('h:List-Unsubscribe')).toBe('<https://shop.example/unsubscribe>')
    const file = form.get('attachment') as File
    expect(file.name).toBe('rechnung-1001.pdf')
    expect(file.type).toBe('application/pdf')
    expect(Buffer.from(await file.arrayBuffer())).toEqual(pdf)
  })

  it('leaves unset fields out', async () => {
    respond({ id: 'm' })
    const { sendMail } = await import('../mailgun')
    await sendMail(minimal)
    const form = call().init.body as FormData
    expect([...form.keys()]).toEqual(['from', 'to', 'subject', 'text'])
  })

  it.each([
    [undefined, 'https://api.eu.mailgun.net'],
    ['true', 'https://api.eu.mailgun.net'],
    ['false', 'https://api.mailgun.net'],
  ])('MAILGUN_USE_EU_REGION_URL=%s → %s', async (flag, base) => {
    vi.stubEnv('MAILGUN_USE_EU_REGION_URL', flag)
    respond({ id: 'm' })
    const { sendMail } = await import('../mailgun')
    await sendMail(minimal)
    expect(call().url).toBe(`${base}/v3/mg.example.com/messages`)
  })

  it('throws on an error response', async () => {
    fetchMock.mockResolvedValue(new Response('Forbidden', { status: 401 }))
    const { sendMail } = await import('../mailgun')
    await expect(sendMail(minimal)).rejects.toThrow('Mailgun error 401: Forbidden')
  })

  it('missing key or domain throws on send, not on import', async () => {
    vi.stubEnv('MAILGUN_DOMAIN', '')
    const { sendMail } = await import('../mailgun')
    await expect(sendMail(minimal)).rejects.toThrow('MAILGUN_API_KEY and MAILGUN_DOMAIN must be set')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('signal', () => {
  const services = {
    brevo: () => import('../brevo'),
    resend: () => import('../resend'),
    mailgun: () => import('../mailgun'),
  }

  beforeEach(() => {
    vi.stubEnv('BREVO_API_KEY', 'xkeysib-test')
    vi.stubEnv('RESEND_API_KEY', 're_test')
    vi.stubEnv('MAILGUN_API_KEY', 'mg-key')
    vi.stubEnv('MAILGUN_DOMAIN', 'mg.example.com')
  })

  it.each(['brevo', 'resend', 'mailgun'] as const)('%s passes it to fetch', async (name) => {
    respond({ id: 'x' })
    const { signal } = new AbortController()
    const { sendMail } = await services[name]()
    await sendMail({ ...minimal, signal })
    expect(call().init.signal).toBe(signal)
  })

  it.each(['brevo', 'resend', 'mailgun'] as const)('%s: an aborted send rejects', async (name) => {
    // Hangs until aborted, as a provider that never answers.
    fetchMock.mockImplementation((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
    }))
    const controller = new AbortController()
    const { sendMail } = await services[name]()
    const sending = sendMail({ ...minimal, signal: controller.signal })
    controller.abort(new Error('took too long'))
    await expect(sending).rejects.toThrow('error: took too long')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
