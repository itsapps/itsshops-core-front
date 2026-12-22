import { beforeEach, describe, expect, it, vi } from 'vitest'
import nunjucks from 'nunjucks'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { hasModuleTemplate } from '../../config/templates'
import { buildModulesProjection } from '../../data/queries'

const coreTemplates = path.resolve(__dirname, '..')
const project = fs.mkdtempSync(path.join(os.tmpdir(), 'modules-'))
const modulesDir = path.join(project, 'overridable/modules')
fs.mkdirSync(modulesDir, { recursive: true })
fs.writeFileSync(
  path.join(modulesDir, 'full.njk'),
  '<p id="m-{{ module._key }}" data-index="{{ _moduleIndex }}" data-first="{{ _isFirstModule }}">Text</p>',
)
fs.writeFileSync(path.join(modulesDir, 'empty.njk'), '{% if module.items %}<ul></ul>{% endif %}\n\n')

const roots = [project, coreTemplates]
const log = vi.fn((_message: string) => '')
const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(roots), { autoescape: true })
env.addFilter('log', log)
env.addFilter('hasModuleTemplate', (type: string) => hasModuleTemplate(type, roots))
const render = (...types: string[]) =>
  env.render('overridable/partials/modules.njk', {
    modules: types.map((_type, i) => ({ _type, _key: `k${i}` })),
  })

beforeEach(() => log.mockClear())

describe('modules partial', () => {
  it('wraps a module with content, unescaped', () => {
    const html = render('full')
    expect(html).toContain('<div class="module module--full">')
    expect(html).toContain('<p id="m-k0" data-index="0" data-first="true">Text</p>')
    expect(log).not.toHaveBeenCalled()
  })

  it('an empty module leaves nothing behind and is no missing template', () => {
    expect(render('empty').trim()).toBe('')
    expect(log).not.toHaveBeenCalled()
  })

  it('a missing template leaves nothing behind and is logged', () => {
    expect(render('nope').trim()).toBe('')
    expect(log).toHaveBeenCalledExactlyOnceWith('No template found for module type: nope')
  })

  it('keeps the CMS position when an empty module comes first', () => {
    const html = render('empty', 'full')
    expect(html.match(/class="module /g)).toHaveLength(1)
    expect(html).toContain('data-index="1" data-first="false"')
  })
})

describe('hasModuleTemplate', () => {
  it('finds project and core templates', () => {
    expect(hasModuleTemplate('empty', roots)).toBe(true)
    expect(hasModuleTemplate('carousel', roots)).toBe(true)
    expect(hasModuleTemplate('nope', roots)).toBe(false)
  })
})

describe('buildModulesProjection', () => {
  it('selects _type and _key before the per-type projections', () => {
    const projection = buildModulesProjection('page', { modules: { page: { full: '{ _type, title }' } } })
    expect(projection).toMatch(/^modules\[disabled != true\]\{\s*_type,\s*_key,\s*_type == /)
    expect(projection).toContain("_type == 'full' => { _type, title }")
  })
})
