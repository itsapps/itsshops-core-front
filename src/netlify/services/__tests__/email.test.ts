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

describe('postMail retry', () => {
  const url = 'https://api.example'
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.useFakeTimers()
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  // A new Response per call: a body can be read only once.
  const answer = (status: number) => async () => jsonResponse({ message: `status ${status}` }, status)
  const networkError = (code: string) => async () => {
    throw new TypeError('fetch failed', { cause: Object.assign(new Error(code), { code }) })
  }
  /** Settled result as text, so a rejection never counts as unhandled while the timers run. */
  const post = (init: RequestInit = {}) =>
    postMail('Brevo', url, init).then((json) => JSON.stringify(json), (e: Error) => e.message)

  it.each([429, 502, 503])('%i, then OK → one result, 2 requests, 0.5 s apart', async (status) => {
    fetchMock.mockImplementationOnce(answer(status)).mockImplementation(async () => jsonResponse({ id: 'x' }))
    const result = post()
    await vi.advanceTimersByTimeAsync(499)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await expect(result).resolves.toBe('{"id":"x"}')
  })

  it.each(['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED'])('%s, then OK → 2 requests', async (code) => {
    fetchMock.mockImplementationOnce(networkError(code)).mockImplementation(async () => jsonResponse({ id: 'x' }))
    const result = post()
    await vi.advanceTimersByTimeAsync(500)
    await expect(result).resolves.toBe('{"id":"x"}')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('cause without a message (several IPs, all refused) → its code', async () => {
    fetchMock.mockImplementation(async () => {
      throw new TypeError('fetch failed', { cause: Object.assign(new AggregateError([]), { code: 'ECONNREFUSED' }) })
    })
    const result = post()
    await vi.runAllTimersAsync()
    await expect(result).resolves.toBe('Brevo error: ECONNREFUSED')
  })

  it('3 × 503 → throws after 1.5 s, no 4th request', async () => {
    fetchMock.mockImplementation(answer(503))
    const result = post()
    await vi.advanceTimersByTimeAsync(1499)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)
    await expect(result).resolves.toBe('Brevo error 503: status 503')
    await vi.runAllTimersAsync()
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it.each([400, 401, 500, 504])('%i → 1 request', async (status) => {
    fetchMock.mockImplementation(answer(status))
    const result = post()
    await vi.runAllTimersAsync()
    await expect(result).resolves.toBe(`Brevo error ${status}: status ${status}`)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it.each(['UND_ERR_SOCKET', 'ECONNRESET', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT'])(
    '%s → 1 request (the mail may be accepted, or a retry does not help)',
    async (code) => {
      fetchMock.mockImplementation(networkError(code))
      const result = post()
      await vi.runAllTimersAsync()
      await expect(result).resolves.toBe(`Brevo error: ${code}`)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    },
  )

  it('aborted request → 1 request', async () => {
    fetchMock.mockRejectedValue(new DOMException('The operation timed out', 'TimeoutError'))
    const result = post()
    await vi.runAllTimersAsync()
    await expect(result).resolves.toBe('Brevo error: The operation timed out')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('2xx whose body breaks off → 1 request (the mail is accepted)', async () => {
    fetchMock.mockImplementation(async () => new Response(new ReadableStream({
      start: (stream) => stream.error(new Error('terminated')),
    })))
    const result = post()
    await vi.runAllTimersAsync()
    await expect(result).resolves.toBe('terminated')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('abort during the wait → rejects at once with the provider error', async () => {
    fetchMock.mockImplementation(answer(503))
    const controller = new AbortController()
    const result = post({ signal: controller.signal })
    await vi.advanceTimersByTimeAsync(100)
    controller.abort()
    await expect(result).resolves.toBe('Brevo error 503: status 503') // no timer advanced
    expect(vi.getTimerCount()).toBe(0)
    expect(fetchMock).toHaveBeenCalledTimes(1)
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
