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

const image = (ctx: object) => {
  const el = document.createElement('div')
  el.innerHTML = env.renderString('{% from "macros/cart.njk" import cartItem with context %}{{ cartItem() }}', ctx)
  return el.querySelector('.cart-item__image')!
}

describe('cartItem image size', () => {
  it('takes width/height from imageSizes.cart', () => {
    const img = image({ imageSizes: { cart: { sizes: [[60, 83]], widths: '60px' } } })
    expect(img.getAttribute('width')).toBe('60')
    expect(img.getAttribute('height')).toBe('83')
  })

  it('omits height when the preset has none', () => {
    const img = image({ imageSizes: { cart: { sizes: [[128, null]], widths: '128px' } } })
    expect(img.getAttribute('width')).toBe('128')
    expect(img.hasAttribute('height')).toBe(false)
  })

  it('renders without imageSizes', () => {
    const img = image({})
    expect(img.hasAttribute('width')).toBe(false)
    expect(img.hasAttribute('height')).toBe(false)
  })
})
