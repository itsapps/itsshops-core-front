import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

// Every core form field needs a `name` or `id` (Chrome DevTools Issues: "A form field element
// has neither an id nor a name attribute"). Prefer `name` — macros/partials can render twice.
const root = path.resolve(__dirname, '..')

function njkFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return e.name === '__tests__' ? [] : njkFiles(p)
    return e.name.endsWith('.njk') ? [p] : []
  })
}

describe('core form fields', () => {
  it('all have a name or id', () => {
    const missing: string[] = []
    for (const file of njkFiles(root)) {
      const src = fs.readFileSync(file, 'utf8')
      for (const m of src.matchAll(/<(input|select|textarea)\b[^>]*>/g)) {
        if (!/\s(name|id)=/.test(m[0])) {
          const line = src.slice(0, m.index).split('\n').length
          missing.push(`${path.relative(root, file)}:${line}`)
        }
      }
    }
    expect(missing).toEqual([])
  })
})
