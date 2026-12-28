import { describe, it, expect } from 'vitest'
import de11ty from '../../i18n/translations/de_11ty.js'
import en11ty from '../../i18n/translations/en_11ty.js'
import de11tyInformal from '../../i18n/translations/de_11ty.informal.js'
import { mergeTranslations } from '../../i18n/merge-translations.js'
import {
  buildPrivacyPolicy,
  missingPrivacyData,
  type PrivacyPolicyInput,
  type PrivacyPolicy,
} from '../privacy-policy.js'
import { richToText } from '../withdrawal-instructions.js'

/** Minimal i18next stand-in: dot-path lookup + {{param}} interpolation; the key when missing. */
const translator = (strings: object) => (key: string, params: Record<string, string> = {}) => {
  const value = key.split('.').reduce<any>((o, k) => o?.[k], strings)
  return typeof value === 'string' ? value.replace(/\{\{(\w+)\}\}/g, (_, p) => params[p] ?? '') : key
}
const tDe = translator(de11ty)
const tEn = translator(en11ty)
const tDu = translator(mergeTranslations(de11ty, de11tyInformal))

const input = (over: Partial<PrivacyPolicyInput> = {}): PrivacyPolicyInput => ({
  company: {
    name: 'Weingut Test',
    address: { line1: 'Hauptstraße 1', zip: '7000', city: 'Eisenstadt', country: 'AT' },
    email: 'shop@weingut.example',
  },
  // Wine shop: checkout + vinofact, Resend, wineNET, withdrawal function, delivery
  features: { checkout: true, users: false, newsletter: false, vinofact: true, ageGate: false, search: true },
  hasDelivery: true,
  hasWithdrawal: true,
  services: { emailProvider: 'resend', mailgunEu: true, wcApi: true },
  captcha: false,
  newsletterCaptcha: true,
  orderMetaRetentionDays: 30,
  countryName: (c) => (c === 'AT' ? 'Österreich' : c),
  formatUpdated: () => 'Oktober 2026',
  ...over,
})

const ids = (p: PrivacyPolicy | null) => p!.sections.map((s) => s.id)
const section = (p: PrivacyPolicy | null, id: string) => p!.sections.find((s) => s.id === id)!
const text = (p: PrivacyPolicy | null, id: string) => section(p, id).paragraphs.map(richToText).join('\n')

describe('privacy policy', () => {
  it('builds the sections of a wine shop with checkout, in order', () => {
    expect(ids(buildPrivacyPolicy(input(), tDe))).toEqual([
      'controller', 'overview', 'hosting', 'content', 'orders', 'payment', 'email', 'withdrawal',
      'orderSystem', 'vinofact', 'storage', 'required', 'automated', 'rights', 'complaint',
    ])
  })

  it('adds account, newsletter and spam protection for a full config', () => {
    const p = buildPrivacyPolicy(input({
      features: { checkout: true, users: true, newsletter: true, vinofact: false, ageGate: true, search: true },
      captcha: true,
    }), tDe)
    expect(ids(p)).toEqual(expect.arrayContaining(['account', 'newsletter', 'captcha']))
    expect(text(p, 'captcha')).toContain('(Registrierung, Passwort vergessen, Newsletter)')
    const noNewsletterCaptcha = buildPrivacyPolicy(input({
      features: { checkout: true, users: true, newsletter: true, vinofact: false, ageGate: true, search: true },
      captcha: true,
      newsletterCaptcha: false,
    }), tDe)
    expect(text(noNewsletterCaptcha, 'captcha')).toContain('(Registrierung, Passwort vergessen)')
    expect(section(p, 'storage').items).toContain('Ihre Bestätigung des Mindestalters,')
  })

  it('leaves out shop sections on a site without checkout', () => {
    const p = buildPrivacyPolicy(input({
      features: { checkout: false, users: false, newsletter: false, vinofact: false, ageGate: false, search: true },
      services: { emailProvider: 'resend', mailgunEu: true, wcApi: true },
    }), tDe)
    expect(ids(p)).toEqual(['controller', 'overview', 'hosting', 'content', 'storage', 'automated', 'rights', 'complaint'])
    expect(text(p, 'overview')).not.toContain('bestellen')
    expect(section(p, 'storage').items).toEqual(['Ihre letzten Suchbegriffe.'])
  })

  it('mentions no orders in email and account texts of a registration-only shop', () => {
    const features = { checkout: false, users: true, newsletter: true, vinofact: false, ageGate: false, search: false }
    for (const t of [tDe, tDu, tEn]) {
      const p = buildPrivacyPolicy(input({ features }), t)
      expect(text(p, 'email') + text(p, 'account')).not.toMatch(/Bestell|\border/i)
    }
  })

  it('mentions no accounts in the email text of a newsletter-only site', () => {
    const features = { checkout: false, users: false, newsletter: true, vinofact: false, ageGate: false, search: false }
    for (const t of [tDe, tDu, tEn]) {
      const p = buildPrivacyPolicy(input({ features }), t)
      expect(ids(p)).not.toContain('account')
      expect(text(p, 'email')).toMatch(/Newsletter|newsletter/)
      expect(text(p, 'email')).not.toMatch(/Konto|account|Bestell|\border/i)
    }
  })

  it('lists recent searches only with site search, and says so when nothing is stored', () => {
    const noSearch = buildPrivacyPolicy(input({
      features: { checkout: false, users: false, newsletter: false, vinofact: false, ageGate: true, search: false },
    }), tDe)
    expect(section(noSearch, 'storage').items).toEqual(['Ihre Bestätigung des Mindestalters.'])
    const nothing = buildPrivacyPolicy(input({
      features: { checkout: false, users: false, newsletter: false, vinofact: false, ageGate: false, search: false },
    }), tDe)
    expect(section(nothing, 'storage').items).toBeUndefined()
    expect(text(nothing, 'storage')).toBe('Wir setzen keine Cookies und speichern keine Daten in Ihrem Browser.')
    const account = buildPrivacyPolicy(input({
      features: { checkout: false, users: true, newsletter: false, vinofact: false, ageGate: false, search: false },
    }), tEn)
    expect(text(account, 'storage')).toContain('customer account')
  })

  it('lists the light/dark choice only with the theme switch', () => {
    const features = { checkout: false, users: false, newsletter: false, vinofact: false, ageGate: false, search: false, themeSwitch: true }
    const p = buildPrivacyPolicy(input({ features }), tDe)
    expect(section(p, 'storage').items).toEqual(['Ihre Auswahl von hellem oder dunklem Design.'])
    expect(text(p, 'storage')).not.toContain('speichern keine Daten')
    expect(section(buildPrivacyPolicy(input({ features }), tDu), 'storage').items).toEqual(['Deine Auswahl von hellem oder dunklem Design.'])
    expect(section(buildPrivacyPolicy(input({ features }), tEn), 'storage').items).toEqual(['your choice of light or dark mode.'])
    expect(section(buildPrivacyPolicy(input(), tDe), 'storage').items!.join()).not.toContain('Design')
  })

  it('returns null and lists missing company data', () => {
    const bad = input({ company: { name: ' ', address: null, email: '' } })
    expect(buildPrivacyPolicy(bad, tDe)).toBeNull()
    expect(missingPrivacyData(bad)).toEqual(['company.name', 'company.address', 'company.email'])
  })

  it('renders extra sections right after embedded content, skipping empty ones', () => {
    const p = buildPrivacyPolicy(input({
      extraSections: [
        { heading: 'Karte', text: 'OpenStreetMap …\n\nZweiter Absatz.' },
        { heading: 'Leer', text: '  ' },
      ],
    }), tDe)
    expect(ids(p).slice(ids(p).indexOf('vinofact'), ids(p).indexOf('vinofact') + 3)).toEqual(['vinofact', 'extra-1', 'storage'])
    expect(section(p, 'extra-1').paragraphs.map(richToText)).toEqual(['OpenStreetMap …', 'Zweiter Absatz.'])
  })

  it('states the carrier only with a delivery method, and the cleanup period', () => {
    expect(text(buildPrivacyPolicy(input(), tDe), 'orders')).toContain('Paketdienstleistungsunternehmen')
    expect(text(buildPrivacyPolicy(input(), tDe), 'orders')).toContain('nach 30 Tagen')
    expect(text(buildPrivacyPolicy(input({ hasDelivery: false }), tDe), 'orders')).not.toContain('Paketdienst')
  })

  it('names the email provider and its region', () => {
    expect(text(buildPrivacyPolicy(input(), tDe), 'email')).toMatch(/Resend[\s\S]*Data Privacy Framework/)
    const eu = buildPrivacyPolicy(input({ services: { emailProvider: 'mailgun', mailgunEu: true, wcApi: false } }), tDe)
    expect(text(eu, 'email')).toMatch(/Mailgun[\s\S]*in der EU verarbeitet/)
    const us = buildPrivacyPolicy(input({ services: { emailProvider: 'mailgun', mailgunEu: false, wcApi: false } }), tDe)
    expect(text(us, 'email')).toContain('EU-Standardvertragsklauseln')
    const brevo = buildPrivacyPolicy(input({ services: { emailProvider: 'brevo', mailgunEu: true, wcApi: false } }), tDe)
    expect(text(brevo, 'email')).toMatch(/Brevo[\s\S]*in der EU verarbeitet/)
    const brevoEn = buildPrivacyPolicy(input({ services: { emailProvider: 'brevo', mailgunEu: true, wcApi: false } }), tEn)
    expect(text(brevoEn, 'email')).toMatch(/Brevo[\s\S]*processed in the EU/)
  })

  it('mentions the DPO only when a contact is set', () => {
    expect(text(buildPrivacyPolicy(input(), tDe), 'controller')).not.toContain('Datenschutzbeauftragte')
    expect(text(buildPrivacyPolicy(input({ dpoContact: 'dsb@weingut.example' }), tDe), 'controller'))
      .toContain('dsb@weingut.example')
  })

  it('links the company email and provider privacy policies', () => {
    const p = buildPrivacyPolicy(input(), tDe)
    expect(section(p, 'rights').paragraphs[0]).toContainEqual({ text: 'shop@weingut.example', href: 'mailto:shop@weingut.example' })
    expect(section(p, 'hosting').paragraphs[0]).toContainEqual({ text: 'Netlify, Inc.', href: 'https://www.netlify.com/privacy/' })
    expect(p!.updated).toBe('Stand: Oktober 2026')
  })

  it('addresses the reader as Du with the informal overlay, and translates to English', () => {
    expect(text(buildPrivacyPolicy(input(), tDu), 'rights')).toMatch(/^Du hast das Recht/)
    expect(text(buildPrivacyPolicy(input(), tDu), 'orders')).toContain('Wenn Du bestellst')
    expect(section(buildPrivacyPolicy(input(), tEn), 'rights').heading).toBe('Your rights')
  })

  it('has every key it uses in all languages', () => {
    const full = input({
      features: { checkout: true, users: true, newsletter: true, vinofact: true, ageGate: true, search: true, themeSwitch: true },
      captcha: true,
      dpoContact: 'x',
    })
    const noCheckout = { ...full, features: { ...full.features, checkout: false } }
    const tracking = { ...full, gtm: true, gtmMarketing: true }
    const trackingNoCheckout = { ...noCheckout, gtm: true, gtmMarketing: false }
    for (const t of [tDe, tEn, tDu]) {
      expect(JSON.stringify(buildPrivacyPolicy(full, t))).not.toMatch(/"privacyPolicy\./)
      expect(JSON.stringify(buildPrivacyPolicy(noCheckout, t))).not.toMatch(/"privacyPolicy\./)
      expect(JSON.stringify(buildPrivacyPolicy(tracking, t))).not.toMatch(/"privacyPolicy\./)
      expect(JSON.stringify(buildPrivacyPolicy(trackingNoCheckout, t))).not.toMatch(/"privacyPolicy\./)
    }
  })

  describe('with GTM (consent banner)', () => {
    const contentSite = (over: Partial<PrivacyPolicyInput> = {}) => input({
      features: { checkout: false, users: false, newsletter: false, vinofact: false, ageGate: false, search: false },
      services: { emailProvider: 'resend', mailgunEu: true, wcApi: false },
      gtm: true,
      ...over,
    })

    it('adds consent and analytics before the extra sections, advertising only with marketing', () => {
      const extraSections = [{ heading: 'OpenAI', text: 'Pixel' }]
      expect(ids(buildPrivacyPolicy(contentSite({ extraSections }), tDe))).toEqual([
        'controller', 'overview', 'hosting', 'content', 'consent', 'analytics', 'extra-1', 'storage',
        'automated', 'rights', 'complaint',
      ])
      const withAds = buildPrivacyPolicy(contentSite({ extraSections, gtmMarketing: true }), tDe)
      expect(ids(withAds).slice(4, 8)).toEqual(['consent', 'analytics', 'advertising', 'extra-1'])
      expect(text(withAds, 'consent')).toContain('Statistik und dem Marketing')
    })

    it('drops the "no analytics" claims and lists the stored choice', () => {
      const p = buildPrivacyPolicy(contentSite(), tDe)
      expect(text(p, 'overview')).not.toContain('keine Analyse')
      expect(text(p, 'overview')).toContain('Nur mit Ihrer Einwilligung')
      expect(text(p, 'storage')).toMatch(/^Ohne Ihre Einwilligung setzen wir keine Cookies/)
      expect(section(p, 'storage').items).toEqual(['Ihre Auswahl im Hinweisfenster zur Einwilligung (zwölf Monate).'])
      expect(text(p, 'analytics')).toContain('höchstens 14 Monate')
    })

    it('puts the settings button on the consent section only', () => {
      const p = buildPrivacyPolicy(contentSite(), tDe)
      expect(p!.sections.filter((s) => s.consentButton).map((s) => s.id)).toEqual(['consent'])
    })

    it('leaves a site without GTM as it was', () => {
      const p = buildPrivacyPolicy(input(), tDe)
      expect(ids(p)).not.toContain('consent')
      expect(text(p, 'overview')).toContain('keine Analyse- oder Tracking-Werkzeuge')
      expect(text(p, 'storage')).toMatch(/^Wir setzen keine Cookies zu Analyse- oder Werbezwecken/)
    })
  })
})
