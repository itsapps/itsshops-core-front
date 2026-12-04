import { describe, it, expect, vi, afterEach } from 'vitest'
import { VINOFACT_API_VERSION, fetchVinofactVintages, fetchVinofactWines, vinofactEndpoint } from '../vinofact'
import { resolveLocaleMaps, resolveVariants, uniqueSoils, wineVarietalSummary } from '../resolve/variants'
import { makeCtx } from '../resolve/context'

const config = {
  enabled: true,
  fields: ['year'] as any,
  integration: { endpoint: 'https://vinofact.test/graphql', accessToken: 't', profileSlug: 'p' },
}
const ok = (wines: any[]) => new Response(JSON.stringify({ data: { wines } }), { status: 200 })
const status = (s: number) => new Response('nope', { status: s })
const run = () => fetchVinofactWines(config, ['1', '2'], ['de'], { retryDelayMs: 0 })

function stubFetch(...results: Array<Response | Error>) {
  const fn = vi.fn()
  for (const r of results) r instanceof Error ? fn.mockRejectedValueOnce(r) : fn.mockResolvedValueOnce(r)
  vi.stubGlobal('fetch', fn)
  return fn
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('fetchVinofactWines', () => {
  it('returns wines keyed by id', async () => {
    stubFetch(ok([{ id: 1 }, { id: 2 }]))
    const map = await run()
    expect([...map.keys()]).toEqual(['1', '2'])
  })

  it('retries once after a network error', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fetch = stubFetch(new TypeError('fetch failed'), ok([{ id: 1 }, { id: 2 }]))
    expect((await run()).size).toBe(2)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('retries once after a 5xx and then fails the build', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fetch = stubFetch(status(503), status(502))
    await expect(run()).rejects.toThrow(/after 2 attempts[\s\S]*status 502/)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('fails immediately on 401 without retrying', async () => {
    const fetch = stubFetch(status(401))
    await expect(run()).rejects.toThrow(/API token/)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('fails on GraphQL errors', async () => {
    stubFetch(new Response(JSON.stringify({ errors: [{ message: 'bad field' }] }), { status: 200 }))
    await expect(run()).rejects.toThrow(/GraphQL error: bad field/)
  })

  it('warns (does not fail) when some wine IDs are missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    stubFetch(ok([{ id: 1 }]))
    expect((await run()).size).toBe(1)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('1 of 2 wine ID(s): 2'))
  })
})

describe('VinoFact dated API', () => {
  it('speaks the 2026-12-03 schema (descriptions keep their line breaks)', () => {
    expect(VINOFACT_API_VERSION).toBe('2026-12-03')
  })

  it('builds the dated endpoint from the origin only', () => {
    expect(vinofactEndpoint('https://www.vinofact.com/api/v1/graphql')).toBe(`https://www.vinofact.com/api/graphql/v${VINOFACT_API_VERSION}/`)
    expect(vinofactEndpoint('http://192.168.178.48:8000/api/v1/graphql')).toBe(`http://192.168.178.48:8000/api/graphql/v${VINOFACT_API_VERSION}/`)
    expect(vinofactEndpoint('')).toBe(`https://www.vinofact.com/api/graphql/v${VINOFACT_API_VERSION}/`)
    expect(vinofactEndpoint(undefined)).toBe(`https://www.vinofact.com/api/graphql/v${VINOFACT_API_VERSION}/`)
    expect(() => vinofactEndpoint('not a url')).toThrow()
  })

  it('requests the dated endpoint of the configured origin', async () => {
    const fetch = stubFetch(ok([{ id: 1 }, { id: 2 }]))
    await run()
    expect(fetch.mock.calls[0][0]).toBe(`https://vinofact.test/api/graphql/v${VINOFACT_API_VERSION}/`)
  })

  it('defaults to www.vinofact.com without an endpoint', async () => {
    const fetch = stubFetch(ok([]))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await fetchVinofactWines({ enabled: true, integration: { accessToken: 't', profileSlug: 'p' } }, ['1'], ['de'])
    expect(fetch.mock.calls[0][0]).toBe(`https://www.vinofact.com/api/graphql/v${VINOFACT_API_VERSION}/`)
  })

  it('selects image alts per locale', async () => {
    const fetch = stubFetch(ok([]))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await fetchVinofactWines({ ...config, fields: ['bottleImage', 'certificates'] }, ['1'], ['de'])
    const { query } = JSON.parse(fetch.mock.calls[0][1].body)
    expect(query).toContain('bottleImage { url alt { de } }')
    expect(query).toContain('image { url alt { de } }')
  })

  it('selects the cuvée flag and the wine texts', async () => {
    const fetch = stubFetch(ok([]))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await fetchVinofactWines({
      ...config,
      fields: ['cuvee', 'tastingNote', 'foodPairing', 'cellarTexts', 'additionalTexts'],
    }, ['1'], ['de'])
    const { query } = JSON.parse(fetch.mock.calls[0][1].body)
    expect(query).toMatch(/\bcuvee\b/)
    expect(query).toContain('tastingNote { de }')
    expect(query).toContain('foodPairing { de }')
    expect(query).toContain('cellarTexts { headline { de } text { de } }')
    expect(query).toContain('additionalTexts { headline { de } text { de } }')
  })

  it('fails without a request on an invalid endpoint', async () => {
    const fetch = stubFetch(ok([]))
    await expect(fetchVinofactWines(
      { ...config, integration: { ...config.integration, endpoint: 'not a url' } }, ['1'], ['de'],
    )).rejects.toThrow()
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('resolveLocaleMaps', () => {
  const data = { bottleImage: { url: 'u', alt: { de: 'x', en: null } } }

  it('falls back to the default locale', () => {
    expect(resolveLocaleMaps(data, 'en', 'de')).toEqual({ bottleImage: { url: 'u', alt: 'x' } })
    expect(resolveLocaleMaps(data, 'de', 'de')).toEqual({ bottleImage: { url: 'u', alt: 'x' } })
  })

  it('gives null when no locale has a value', () => {
    expect(resolveLocaleMaps({ bottleImage: { url: 'u', alt: { de: null, en: null } } }, 'en', 'de'))
      .toEqual({ bottleImage: { url: 'u', alt: null } })
  })

  it('resolves free texts per field, with fallback', () => {
    const texts = { cellarTexts: [{ headline: { de: 'Ausbau', en: 'Ageing' }, text: { de: 'x', en: null } }] }
    expect(resolveLocaleMaps(texts, 'en', 'de')).toEqual({ cellarTexts: [{ headline: 'Ageing', text: 'x' }] })
  })

  it('recurses into arrays', () => {
    expect(resolveLocaleMaps({ certificates: [{ image: { url: 'u', alt: { de: 'Bio' } } }] }, 'de', 'de'))
      .toEqual({ certificates: [{ image: { url: 'u', alt: 'Bio' } }] })
  })
})

describe('wineVarietalSummary', () => {
  const translate = (key: string) => (key === 'product.wine.cuvee' ? 'Cuvée' : key)

  it('says "Cuvée" for a blend, whatever the varietals', () => {
    expect(wineVarietalSummary({ cuvee: true, varietals: [{ name: 'A' }] }, translate)).toBe('Cuvée')
    expect(wineVarietalSummary({ cuvee: true }, translate)).toBe('Cuvée')
  })

  it('joins the varietal names otherwise, dropping blank ones', () => {
    expect(wineVarietalSummary({ varietals: [{ name: 'A' }, { name: 'B' }] }, translate)).toBe('A, B')
    expect(wineVarietalSummary({ cuvee: false, varietals: [{ name: 'A' }, { name: ' ' }, { name: null }] }, translate)).toBe('A')
  })

  it('is null when nothing is known', () => {
    expect(wineVarietalSummary({}, translate)).toBeNull()
    expect(wineVarietalSummary({ cuvee: false, varietals: [] }, translate)).toBeNull()
  })
})

describe('uniqueSoils', () => {
  it('keeps the first entry per name (trimmed, case-insensitive), blank names untouched', () => {
    expect(uniqueSoils([
      { id: '1', name: 'Löss' }, { id: '2', name: 'Kalk' }, { id: '3', name: ' löss ' },
      { id: '4', name: null }, { id: '5', name: null },
    ])).toEqual([{ id: '1', name: 'Löss' }, { id: '2', name: 'Kalk' }, { id: '4', name: null }, { id: '5', name: null }])
  })
})

describe('resolveVariants — VinoFact wine', () => {
  const resolveWineVariant = (vinofactWine: Record<string, unknown>, locale = 'de') => {
    const product = { _id: 'p', kind: 'wine', title: [{ language: 'de', value: 'Wein' }], price: 1000 }
    const variant = { _id: 'v', productId: 'p', status: 'active', wine: { vinofactWineId: '7', volume: 750 } }
    const ctx = makeCtx(locale as never, 'de' as never, (k: string) => (k === 'product.wine.cuvee' ? 'Cuvée' : k))
    return resolveVariants([variant], new Map([['p', product]]), ctx,
      { de: { product: 'produkt' } } as never, new Map(), new Map([['p', [variant]]]),
      new Map([['7', { id: '7', slug: 'wein', title: 'Wein', ...vinofactWine }]]))[0]
  }

  it('sets varietalSummary from the resolved data', () => {
    expect(resolveWineVariant({ cuvee: true }).wine?.varietalSummary).toBe('Cuvée')
    expect(resolveWineVariant({ varietals: [{ name: { de: 'Zweigelt' } }] }).wine?.varietalSummary).toBe('Zweigelt')
    expect(resolveWineVariant({}).wine?.varietalSummary).toBeNull()
  })

  it('lists a soil once, also when VinoFact has it in two layers', () => {
    const r = resolveWineVariant({ terroir: { id: 't', name: { de: 'Ried' }, soils: [
      { id: '1', name: { de: 'Löss' } }, { id: '2', name: { de: 'Kalk' } }, { id: '3', name: { de: 'Löss' } },
    ] } })
    expect((r.wine?.terroir as { soils: { name: string }[] }).soils.map((soil) => soil.name)).toEqual(['Löss', 'Kalk'])
  })

  it('collapses the line breaks of the description in the meta description fallback', () => {
    const r = resolveWineVariant({ description: { de: 'Am Gaumen.\r\nLanger Abgang.\n\nTrinken.' } })
    expect(r.wine?.description).toBe('Am Gaumen.\r\nLanger Abgang.\n\nTrinken.')
    expect(r.seo.metaDescription).toBe('Am Gaumen. Langer Abgang. Trinken.')
  })
})

describe('fetchVinofactVintages', () => {
  const integration = config.integration

  it('asks only for id, year and nonVintage; normalizes the values', async () => {
    const fetch = stubFetch(ok([{ id: 1, year: '2022', nonVintage: true }, { id: 2, year: null, nonVintage: false }]))
    const map = await fetchVinofactVintages(integration, ['1', '2'], { retryDelayMs: 0 })
    expect(map.get('1')).toEqual({ year: '2022', nonVintage: true })
    expect(map.get('2')).toEqual({ year: null, nonVintage: false })
    const body = JSON.parse(fetch.mock.calls[0][1].body)
    expect(body.query).toMatch(/\{ id year nonVintage \}/)
    expect(body.variables).toEqual({ profileSlug: 'p', ids: ['1', '2'] })
  })

  it('retries once, then fails with its own message', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fetch = stubFetch(status(503), status(503))
    await expect(fetchVinofactVintages(integration, ['1'], { retryDelayMs: 0 }))
      .rejects.toThrow(/VinoFact request failed after 2 attempts/)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('no ids: no request', async () => {
    const fetch = stubFetch()
    expect((await fetchVinofactVintages(integration, [])).size).toBe(0)
    expect(fetch).not.toHaveBeenCalled()
  })
})
