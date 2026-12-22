// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { open } from '../lightbox.js' // vi.mock below is hoisted above this import

// Minimal embla stub: scrolls at once, stops at the bounds (loop: false).
vi.mock('embla-carousel', () => ({
  default: (root: HTMLElement, { startIndex }: { startIndex: number }) => {
    let index = startIndex
    const last = root.querySelectorAll('.lightbox__slide').length - 1
    let onSelect = () => {}
    const go = (to: number) => {
      if (to < 0 || to > last) return
      index = to
      onSelect()
    }
    return {
      on: (_event: string, fn: () => void) => { onSelect = fn },
      selectedScrollSnap: () => index,
      canScrollPrev: () => index > 0,
      canScrollNext: () => index < last,
      scrollPrev: () => go(index - 1),
      scrollNext: () => go(index + 1),
      destroy: () => {},
    }
  },
}))

const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!
const press = (key: string) =>
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))

describe('lightbox at the first and last image', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () { this.open = true }
    window.matchMedia = vi.fn().mockReturnValue({ matches: false })
    $('[data-lightbox]')?.remove()
    const item = { src: 'a.jpg', srcset: '', sizes: '', width: 1, alt: '', caption: '', download: '' }
    document.body.insertAdjacentHTML('afterbegin', `
      <div data-lightbox>
        <button data-gallery-open data-gallery-index="0"></button>
        <script type="application/json" data-lightbox-items>${JSON.stringify([item, item])}</script>
      </div>`)
    open($('[data-gallery-open]'))
  })

  it('marks the button without a further image, and keeps the focus on it', () => {
    const next = $('[data-lb-next]')
    expect($('[data-lb-prev]').getAttribute('aria-disabled')).toBe('true')
    expect(next.getAttribute('aria-disabled')).toBe('false')
    next.focus()
    next.click()
    expect($('.lightbox__counter').textContent).toBe('2/2')
    expect(next.getAttribute('aria-disabled')).toBe('true')
    // a disabled button drops the focus in browsers (jsdom keeps it)
    expect(next.hasAttribute('disabled')).toBe(false)
    expect(document.activeElement).toBe(next)
    next.click()
    expect($('.lightbox__counter').textContent).toBe('2/2')
    press('ArrowLeft')
    expect($('.lightbox__counter').textContent).toBe('1/2')
  })

  it('hides all slides but the current one from screen readers', () => {
    const hidden = () => [...document.querySelectorAll('.lightbox__slide')].map((s) => s.getAttribute('aria-hidden'))
    expect(hidden()).toEqual([null, 'true'])
    $('[data-lb-next]').click()
    expect(hidden()).toEqual(['true', null])
  })
})
