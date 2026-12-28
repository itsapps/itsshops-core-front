// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { initGallery } from '../gallery.js' // vi.mock below is hoisted above this import

// Minimal embla stub: records event handlers and the selected index per instance.
type Handler = () => void
const instances: { handlers: Record<string, Handler[]>; selected: number; previous: number; root: HTMLElement; loop?: boolean }[] = []
vi.mock('embla-carousel', () => ({
  default: (root: HTMLElement, options?: { loop?: boolean }) => {
    const inst = { handlers: {} as Record<string, Handler[]>, selected: 0, previous: 0, root, loop: options?.loop }
    instances.push(inst)
    const api = {
      on: (ev: string, fn: Handler) => { (inst.handlers[ev] ??= []).push(fn); return api },
      scrollTo: (i: number) => { inst.previous = inst.selected; inst.selected = i; inst.handlers.select?.forEach(fn => fn()) },
      scrollPrev: () => { if (api.canScrollPrev()) api.scrollTo(inst.selected - 1) },
      scrollNext: () => { if (api.canScrollNext()) api.scrollTo(inst.selected + 1) },
      canScrollPrev: () => inst.selected > 0,
      canScrollNext: () => inst.selected < api.scrollSnapList().length - 1,
      scrollSnapList: () => Array.from(root.querySelectorAll('.embla__slide')),
      selectedScrollSnap: () => inst.selected,
      previousScrollSnap: () => inst.previous,
      slideNodes: () => Array.from(root.querySelectorAll<HTMLElement>('.embla-thumbs__slide')),
    }
    return api
  },
}))


describe('gallery loop', () => {
  it('loops only with data-gallery-loop', () => {
    instances.length = 0
    const slides = '<div class="embla__viewport"><div class="embla__slide"></div><div class="embla__slide"></div></div>'
    document.body.innerHTML = `<div data-gallery>${slides}</div><div data-gallery data-gallery-loop>${slides}</div>`
    initGallery()
    expect(instances.map(i => i.loop)).toEqual([false, true])
  })
})

describe('gallery thumbs', () => {
  beforeEach(() => { instances.length = 0 })

  it('moves aria-current to the selected thumb', () => {
    document.body.innerHTML = `
      <div data-gallery>
        <div class="embla"><div class="embla__viewport"><div class="embla__container"></div></div></div>
        <div class="embla-thumbs"><div class="embla-thumbs__viewport"><div class="embla-thumbs__container">
          <div class="embla-thumbs__slide embla-thumbs__slide--selected"><button aria-current="true">1</button></div>
          <div class="embla-thumbs__slide"><button>2</button></div>
        </div></div></div>
      </div>`
    initGallery()
    const [main] = instances
    main.previous = 0
    main.selected = 1
    main.handlers.select.forEach(fn => fn())
    const buttons = document.querySelectorAll('.embla-thumbs__slide button')
    expect(buttons[0].hasAttribute('aria-current')).toBe(false)
    expect(buttons[1].getAttribute('aria-current')).toBe('true')
    expect(buttons[1].parentElement!.classList.contains('embla-thumbs__slide--selected')).toBe(true)
  })
})

describe('gallery controls', () => {
  beforeEach(() => {
    instances.length = 0
    document.body.innerHTML = `
      <div data-gallery>
        <div class="embla"><div class="embla__viewport"><div class="embla__container">
          <div class="embla__slide"><img loading="eager"></div><div class="embla__slide"><img loading="lazy"></div>
        </div></div></div>
        <div data-gallery-controls hidden>
          <button data-gallery-prev></button><span data-gallery-dot></span><span data-gallery-dot></span><button data-gallery-next></button>
          <span data-gallery-status data-t-position="Bild {current} von {total}"></span>
        </div>
      </div>`
    initGallery()
  })
  const el = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!
  const selectedDots = () => Array.from(document.querySelectorAll('[data-gallery-dot]'), d => d.classList.contains('gallery-controls__dot--selected'))

  it('shows the controls, says nothing yet', () => {
    expect(el('[data-gallery-controls]').hidden).toBe(false)
    expect(el('[data-gallery-prev]').getAttribute('aria-disabled')).toBe('true')
    expect(el('[data-gallery-next]').getAttribute('aria-disabled')).toBe('false')
    expect(el('[data-gallery-status]').textContent).toBe('')
  })

  it('pages, moves the dot, announces the position and marks the bounds without `disabled`', () => {
    el('[data-gallery-next]').click()
    expect(selectedDots()).toEqual([false, true])
    expect(el('[data-gallery-status]').textContent).toBe('Bild 2 von 2')
    expect(el('[data-gallery-next]').getAttribute('aria-disabled')).toBe('true')
    expect(el<HTMLButtonElement>('[data-gallery-next]').disabled).toBe(false)
    el('[data-gallery-prev]').click()
    expect(selectedDots()).toEqual([true, false])
  })

  it('loads the other images on the first sign of interest', () => {
    const img = document.querySelectorAll('img')[1]
    expect(img.getAttribute('loading')).toBe('lazy')
    img.loading = 'lazy' // jsdom has no `loading` property of its own
    document.querySelector('[data-gallery]')!.dispatchEvent(new Event('pointerenter'))
    expect(img.loading).toBe('eager')
  })
})
