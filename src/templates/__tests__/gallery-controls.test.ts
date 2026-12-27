// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import nunjucks from 'nunjucks'
import path from 'node:path'

const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.resolve(__dirname, '..')), { autoescape: true })
env.addFilter('trans', (key: string) => key)
env.addFilter('stegaClean', (s: string) => s)

const render = (ctx: object) => {
  const el = document.createElement('div')
  el.innerHTML = env.renderString('{% include "overridable/gallery/controls.njk" %}', ctx)
  return el
}

describe('gallery controls', () => {
  it('renders nothing for fewer than two images', () => {
    expect(render({}).children).toHaveLength(0)
    expect(render({ _galleryImages: [{}] }).children).toHaveLength(0)
  })

  it('starts hidden, with named buttons, one dot per image and the label in the group name', () => {
    const el = render({ _galleryImages: [{}, {}, {}], _galleryLabel: 'Ring "A"' })
    const controls = el.querySelector<HTMLElement>('[data-gallery-controls]')!
    expect(controls.hidden).toBe(true)
    expect(controls.getAttribute('aria-label')).toBe('gallery.carousel: Ring "A"')
    expect(Array.from(el.querySelectorAll('button'), (b) => b.getAttribute('aria-label'))).toEqual(['gallery.previous', 'gallery.next'])
    expect(el.querySelectorAll('[data-gallery-dot]')).toHaveLength(3)
    expect(el.querySelectorAll('.gallery-controls__dot--selected')).toHaveLength(1)
  })
})
