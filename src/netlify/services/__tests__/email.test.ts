import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { parseAddress, postMail, sendMail, toBase64 } from '../email'

const params = { from: 'Shop <shop@example.com>', to: 'kunde@example.com', subject: 'Hi', text: 'Text' }

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

describe('parseAddress', () => {
  it('bare address', () => {
    expect(parseAddress('a@example.com')).toEqual({ email: 'a@example.com' })
    expect(parseAddress('  a@example.com ')).toEqual({ email: 'a@example.com' })
  })
  it('Name <address>', () => {
    expect(parseAddress('Weingut Muster <shop@example.com>')).toEqual({ name: 'Weingut Muster', email: 'shop@example.com' })
  })
  it('quoted name with a comma, quotes stripped', () => {
    expect(parseAddress('"Shop, Inc." <shop@example.com>')).toEqual({ name: 'Shop, Inc.', email: 'shop@example.com' })
  })
  it('empty name → address only', () => {
    expect(parseAddress('<shop@example.com>')).toEqual({ email: 'shop@example.com' })
  })
})

describe('toBase64', () => {
  it('encodes a Buffer and a raw string', () => {
    expect(toBase64(Buffer.from('%PDF'))).toBe('JVBERg==')
    expect(toBase64('%PDF')).toBe('JVBERg==')
  })
})

describe('postMail', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('POSTs with a User-Agent and returns the JSON body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: 'x' }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(postMail('Resend', 'https://api.example/send', { body: '{}' })).resolves.toEqual({ id: 'x' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.example/send')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('user-agent')).toBe('itsshops-core-front')
  })

  it('non-2xx with JSON → the message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ name: 'validation_error', message: 'Invalid `to`' }, 422)))
    await expect(postMail('Resend', 'https://api.example', {})).rejects.toThrow('Resend error 422: Invalid `to`')
  })

  it('non-2xx without JSON → the start of the text', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Forbidden'.padEnd(300, '!'), { status: 401 })))
    const error = await postMail('Mailgun', 'https://api.example', {}).catch((e: Error) => e)
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe(`Mailgun error 401: ${'Forbidden'.padEnd(200, '!')}`)
  })

  it('rejected fetch → wrapped with the cause', async () => {
    const cause = new Error('getaddrinfo ENOTFOUND api.brevo.com')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed', { cause })))
    const error = await postMail('Brevo', 'https://api.example', {}).catch((e: Error) => e)
    expect((error as Error).message).toBe('Brevo error: getaddrinfo ENOTFOUND api.brevo.com')
    expect((error as Error).cause).toBeInstanceOf(TypeError)
  })
})

describe('sendMail (provider switch)', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: 'r1', messageId: '<b1@brevo>' }))
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('RESEND_API_KEY', 're_test')
    vi.stubEnv('BREVO_API_KEY', 'xkeysib-test')
    vi.stubEnv('MAILGUN_API_KEY', 'mg-test')
    vi.stubEnv('MAILGUN_DOMAIN', 'mg.example.com')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('unset → resend', async () => {
    vi.stubEnv('EMAIL_PROVIDER', undefined)
    await sendMail(params)
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.resend.com/emails')
  })

  it.each([
    ['resend', 'https://api.resend.com/emails'],
    ['brevo', 'https://api.brevo.com/v3/smtp/email'],
    ['mailgun', 'https://api.eu.mailgun.net/v3/mg.example.com/messages'],
  ])('%s → its endpoint', async (provider, url) => {
    vi.stubEnv('EMAIL_PROVIDER', provider)
    await sendMail(params)
    expect(fetchMock.mock.calls[0][0]).toBe(url)
  })

  it('params.provider wins; EMAIL_PROVIDER is not read, even an unknown one', async () => {
    vi.stubEnv('EMAIL_PROVIDER', 'sendgrid')
    await sendMail({ ...params, provider: 'brevo' })
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.brevo.com/v3/smtp/email')
  })

  it('unknown provider throws, listing all three', async () => {
    vi.stubEnv('EMAIL_PROVIDER', 'sendgrid')
    await expect(sendMail(params)).rejects.toThrow('Unknown EMAIL_PROVIDER "sendgrid". Supported: "resend", "brevo", "mailgun"')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
