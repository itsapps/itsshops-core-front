// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import nunjucks from 'nunjucks'
import path from 'node:path'
import { paragraphs } from '../../filters'

const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.resolve(__dirname, '..')), { autoescape: true })
env.addFilter('paragraphs', paragraphs)

const render = (product: object) =>
  env.renderString('{% from "macros/product.njk" import productDescription %}{{ productDescription(product) }}', { product })

const doc = (html: string) => {
  const el = document.createElement('div')
  el.innerHTML = html
  return el
}

describe('productDescription', () => {
  it('escapes the VinoFact description (plain text, not HTML)', () => {
    const el = doc(render({ description: null, wine: { description: 'Ein <b>kräftiger</b> Wein' } }))
    expect(el.querySelector('b')).toBeNull()
    expect(el.querySelector('.product__description')?.textContent).toBe('Ein <b>kräftiger</b> Wein')
  })

  it('renders the line breaks of the VinoFact description', () => {
    const el = doc(render({ description: null, wine: { description: 'a\r\nb\n\nc' } }))
    const ps = el.querySelectorAll('.product__description p')
    expect(ps).toHaveLength(2)
    expect(ps[0].innerHTML).toBe('a<br>b')
    expect(ps[1].textContent).toBe('c')
  })

  it("the editor's description wins over the wine's", () => {
    const el = doc(render({ description: 'Eigener Text', wine: { description: 'VinoFact-Text' } }))
    expect(el.querySelector('.product__description')?.textContent).toBe('Eigener Text')
  })
})
