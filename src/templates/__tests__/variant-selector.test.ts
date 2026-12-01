// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import nunjucks from 'nunjucks'
import path from 'node:path'
import de from '../../i18n/translations/de_11ty'

const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.resolve(__dirname, '..')), { autoescape: true })
env.addFilter('trans', (key: string) => {
  const value = key.split('.').reduce<any>((o, k) => o?.[k], de)
  return typeof value === 'string' ? value : key
})
env.addFilter('formatVolume', (v: unknown) => String(v ?? ''))

const render = (product: object, cfg: object) => {
  const el = document.createElement('div')
  el.innerHTML = env.renderString(
    '{% from "macros/product.njk" import productVariantSelector %}{{ productVariantSelector(product, cfg) }}',
    { product, cfg },
  )
  return el
}

const opt = (value: string, selected = false) => ({ value, label: value, url: `/${value}`, selected, status: 'active' })
const wine = {
  kind: 'wine',
  locale: 'de',
  siblings: [],
  variantAxes: [
    { key: 'vintage', title: null, displayMode: null, format: null, options: [opt('2022', true), opt('2023')] },
    { key: 'volume', title: null, displayMode: null, format: 'volume', options: [opt('750', true), opt('1500')] },
  ],
}

function expectLabels(el: HTMLElement, srOnly: boolean) {
  const selects = [...el.querySelectorAll('select')]
  expect(selects).toHaveLength(2)
  const texts = selects.map(select => {
    const id = select.getAttribute('aria-labelledby')!
    const label = el.querySelector(`#${id}`)!
    expect(label).not.toBeNull()
    expect(label.classList.contains('product__variants__label')).toBe(true)
    expect(label.classList.contains('sr-only')).toBe(srOnly)
    expect(select.closest('[role="group"]')!.getAttribute('aria-labelledby')).toBe(id)
    return label.textContent
  })
  expect(texts).toEqual(['Jahrgang', 'Inhalt'])
  expect(selects.map(s => s.getAttribute('name'))).toEqual(['product__variants-vintage', 'product__variants-volume'])
}

describe('productVariantSelector', () => {
  it('axes, showLabels: false → labels kept as sr-only accessible names', () => {
    expectLabels(render(wine, { wine: { showLabels: false } }), true)
  })

  it('axes, default → visible labels', () => {
    expectLabels(render(wine, {}), false)
  })

  it('combined → one named select with aria-label', () => {
    const el = render(
      { kind: 'other', locale: 'de', url: '/a', label: 'A', variantAxes: [], siblings: [{ url: '/b', label: 'B', status: 'active' }] },
      {},
    )
    const selects = el.querySelectorAll('select')
    expect(selects).toHaveLength(1)
    expect(selects[0].getAttribute('name')).toBe('product__variants')
    expect(selects[0].getAttribute('aria-label')).toBeTruthy()
  })
})
