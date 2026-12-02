// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { focusAfterRemoval, syncRows } from '../cart-rows.js'

const row = (id: string) => {
  const el = document.createElement('div')
  el.setAttribute('data-cart-item', '')
  el.dataset.cartItemId = id
  el.innerHTML = `<button data-qty-increase>+</button><button data-cart-remove>x</button>`
  return el
}
const ids = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>('[data-cart-item]')).map(r => r.dataset.cartItemId)

describe('syncRows', () => {
  let c: HTMLElement
  let created: string[]
  const create = (id: string) => { created.push(id); return row(id) }

  beforeEach(() => {
    document.body.innerHTML = '<div id="c"><p data-cart-empty>empty</p></div><button id="fb" tabindex="-1"></button>'
    c = document.getElementById('c')!
    created = []
  })

  it('creates in order after non-row children, reuses on the next render', () => {
    const first = syncRows(c, ['a', 'b'], create, null)
    expect(ids(c)).toEqual(['a', 'b'])
    expect(c.firstElementChild?.hasAttribute('data-cart-empty')).toBe(true)
    const second = syncRows(c, ['a', 'b', 'c'], create, null)
    expect(second.get('a')).toBe(first.get('a'))
    expect(created).toEqual(['a', 'b', 'c'])
    expect(ids(c)).toEqual(['a', 'b', 'c'])
  })

  it('removes rows no longer wanted, leaves the empty text', () => {
    syncRows(c, ['a', 'b', 'c'], create, null)
    syncRows(c, ['a', 'c'], create, null)
    expect(ids(c)).toEqual(['a', 'c'])
    syncRows(c, [], create, null)
    expect(ids(c)).toEqual([])
    expect(c.querySelector('[data-cart-empty]')).not.toBeNull()
  })

  it('reorders to the wanted order', () => {
    syncRows(c, ['a', 'b', 'c'], create, null)
    syncRows(c, ['c', 'a', 'b'], create, null)
    expect(ids(c)).toEqual(['c', 'a', 'b'])
  })

  it('create returning null skips the id', () => {
    expect(syncRows(c, ['a'], () => null, null).size).toBe(0)
    expect(ids(c)).toEqual([])
  })

  it('a focused row that stays keeps the focus', () => {
    const rows = syncRows(c, ['a', 'b'], create, null)
    const plus = rows.get('a')!.querySelector<HTMLElement>('[data-qty-increase]')!
    plus.focus()
    syncRows(c, ['a', 'b'], create, null)
    expect(document.activeElement).toBe(plus)
  })

  it('removing the focused row: next kept row, else previous, else fallback', () => {
    const rows = syncRows(c, ['a', 'b', 'c'], create, null)
    rows.get('b')!.querySelector<HTMLElement>('[data-cart-remove]')!.focus()
    syncRows(c, ['a', 'c'], create, null)
    expect(document.activeElement).toBe(rows.get('c')!.querySelector('[data-cart-remove]'))

    rows.get('c')!.querySelector<HTMLElement>('[data-cart-remove]')!.focus()
    syncRows(c, ['a'], create, null)
    expect(document.activeElement).toBe(rows.get('a')!.querySelector('[data-cart-remove]'))

    rows.get('a')!.querySelector<HTMLElement>('[data-cart-remove]')!.focus()
    const fb = document.getElementById('fb')!
    syncRows(c, [], create, fb)
    expect(document.activeElement).toBe(fb)
  })

  it('removing several rows skips the ones that also go', () => {
    const rows = syncRows(c, ['a', 'b', 'c', 'd'], create, null)
    rows.get('b')!.querySelector<HTMLElement>('[data-cart-remove]')!.focus()
    syncRows(c, ['a', 'd'], create, null)
    expect(document.activeElement).toBe(rows.get('d')!.querySelector('[data-cart-remove]'))
  })
})

describe('focusAfterRemoval', () => {
  it('only acts when the row holds the focus; skips rows that are not kept', () => {
    document.body.innerHTML = '<div id="c"></div><button id="other"></button>'
    const c = document.getElementById('c')!
    const [a, b, d] = ['a', 'b', 'd'].map(row)
    c.append(a, b, d)
    const other = document.getElementById('other')!
    other.focus()
    focusAfterRemoval(a, null)
    expect(document.activeElement).toBe(other)

    a.querySelector<HTMLElement>('[data-cart-remove]')!.focus()
    focusAfterRemoval(a, null, r => r !== b)
    expect(document.activeElement).toBe(d.querySelector('[data-cart-remove]'))
  })
})
