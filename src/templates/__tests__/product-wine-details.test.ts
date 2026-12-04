// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest'
import nunjucks from 'nunjucks'
import path from 'node:path'
import i18next from 'i18next'
import de from '../../i18n/translations/de_11ty'
import en from '../../i18n/translations/en_11ty'

const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.resolve(__dirname, '..')), { autoescape: true })
const i18n = i18next.createInstance()

beforeAll(async () => {
  await i18n.init({ lng: 'de', resources: { de: { translation: de }, en: { translation: en } } })
  env.addFilter('trans', (key: string, params: Record<string, unknown> = {}) => i18n.t(key, params))
  env.addFilter('formatVolume', (ml: number) => `${ml}ml`)
  env.addFilter('map', (list: Record<string, unknown>[], key: string) => list.map((item) => item[key]))
})

const labels = (wine: object, locale = 'de') => {
  const el = document.createElement('div')
  el.innerHTML = env.renderString(
    '{% from "macros/product.njk" import productWineDetails %}{{ productWineDetails(product) }}',
    { product: { kind: 'wine', locale, wine } },
  )
  return [...el.querySelectorAll('dt')].map((dt) => dt.textContent?.trim())
}

const names = (...n: string[]) => n.map((name) => ({ name }))

describe('productWineDetails list labels', () => {
  it('singular for one entry', () => {
    expect(labels({
      varietals: names('Riesling'),
      classifications: names('ÖTW Erste Lage'),
      qualityGrades: names('Kamptal DAC'),
      terroir: { soils: names('Löss') },
      awards: names('Falstaff'),
    })).toEqual(['Rebsorte', 'Klassifikation', 'Qualitätsstufe', 'Boden', 'Auszeichnung'])
  })

  it('plural for several entries', () => {
    expect(labels({
      varietals: names('Riesling', 'Grüner Veltliner'),
      classifications: names('A', 'B'),
      qualityGrades: names('A', 'B'),
      terroir: { soils: names('Löss', 'Lehm') },
      awards: names('Falstaff', 'Parker'),
    })).toEqual(['Rebsorten', 'Klassifikationen', 'Qualitätsstufen', 'Böden', 'Auszeichnungen'])
  })

  it('English plurals', () => {
    expect(labels({ varietals: names('A', 'B'), terroir: { soils: names('A') } }, 'en'))
      .toEqual(['Grape varieties', 'Soil'])
  })
})
