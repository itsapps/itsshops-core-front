import { describe, it, expect } from 'vitest'
import { markdown } from '../index'

describe('markdown (restricted, for VinoFact free texts)', () => {
  it('escapes raw HTML', () => {
    const html = markdown('<script>alert(1)</script> <b>x</b>')
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<b>')
    expect(html).toContain('&lt;script&gt;')
  })

  it('does not link javascript: URLs', () => {
    const html = markdown('[x](javascript:alert(1))')
    expect(html).not.toContain('<a')
  })

  it('renders links same-tab, without target/rel', () => {
    expect(markdown('[Weingut](https://example.com)')).toBe('<p><a href="https://example.com">Weingut</a></p>\n')
  })

  it('emits no headings', () => {
    expect(markdown('# Titel')).not.toMatch(/<h\d/)
    expect(markdown('Titel\n===')).not.toMatch(/<h\d/)
  })

  it('emits no images', () => {
    expect(markdown('![a](https://example.com/a.jpg)')).not.toContain('<img')
  })

  it('turns a single newline into <br>, also \\r\\n', () => {
    expect(markdown('a\nb')).toBe('<p>a<br>\nb</p>\n')
    expect(markdown('a\r\nb')).toBe('<p>a<br>\nb</p>\n')
  })

  it('separates paragraphs on blank lines', () => {
    expect(markdown('a\n\nb')).toBe('<p>a</p>\n<p>b</p>\n')
  })

  it('keeps an indented text as text (no <pre>)', () => {
    const html = markdown('    eingerückt')
    expect(html).not.toContain('<pre')
    expect(html).toContain('eingerückt')
  })

  it('keeps no fences or tables', () => {
    expect(markdown('```\ncode\n```')).not.toContain('<pre')
    expect(markdown('| a | b |\n|---|---|\n| 1 | 2 |')).not.toContain('<table')
  })

  it('renders lists and emphasis', () => {
    expect(markdown('- a\n- b')).toContain('<ul>')
    expect(markdown('**b** *i*')).toBe('<p><strong>b</strong> <em>i</em></p>\n')
  })

  it('gives an empty string for anything but a non-blank string', () => {
    expect(markdown(null)).toBe('')
    expect(markdown(undefined)).toBe('')
    expect(markdown('')).toBe('')
    expect(markdown('  \n ')).toBe('')
    expect(markdown(42)).toBe('')
  })
})
