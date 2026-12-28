export default {
  navigation: {
    goHome: "Zur Startseite",
    ariaGoHome: "Zur Startseite",
    mainMenu: "Hauptmenü",
    footerMenu: "Fußzeilenmenü",
    openMainMenu: "Hauptmenü",
    ariaOpenMainMenu: "Hauptmenü öffnen",
    closeMainMenu: "Schließen",
    ariaCloseMainMenu: "Hauptmenü schließen",
    openSubmenu: "Untermenü",
    ariaOpenSubmenu: "Untermenü öffnen",
    openCart: "Warenkorb",
    ariaOpenCart: "Zum Warenkorb",
  },
  language: {
    select: "Sprache wählen",
    ariaSelect: "Sprache wählen",
    change: "Sprache ändern",
    ariaChange: "Sprache ändern",
    names: {
      de: "Deutsch",
      en: "English",
    },
  },
  skipLink: {
    title: 'Zum Hauptinhalt springen',
  },
  theme: {
    dark: "Dunkles Design",
  },
  cart: {
    ariaMain: "Warenkorb",
    title: "Warenkorb",
    close: "Schließen",
    ariaClose: "Warenkorb schließen",
    empty: "Ihr Warenkorb ist leer.",
    subtotal: "Zwischensumme",
    subtotalNote: "Inkl. MwSt., zzgl. Versandkosten. Versand, Mengenrabatte und Gutscheine werden an der Kasse berechnet.",
    removeProduct: "Löschen",
    ariaRemoveProduct: "Aus dem Warenkorb löschen",
    counter: {
      decreaseQuantity: "Menge um eins verringern",
      increaseQuantity: "Menge um eins erhöhen",
      quantity: "Menge",
      manuallySetQuantity: "Menge manuell eingeben",
    },
    toCheckout: "Zur Kasse",

    // ariaQuantity: "Menge",
    // tax: "Inkludierte Steuern",
    // shipping: "Versand",
    // discount: "Ermäßigung",
    // itemsChanged: "Der Warenkorb hat sich geändert",
    // productRemoved: "Produkt nicht mehr im Sortiment",
    // ariaRemoveVoucher: "Gutschein löschen",
    // ariaEnableVoucher: "Gutschein aktivieren",
    // ariaDisableVoucher: "Gutschein deaktivieren",
    // vouchers: "Gutscheine",
    // addVoucher: "Gutschein hinzufügen",
    // addVoucherLoading: "Gutschein wird hinzugefügt...",
    
  },
  product: {
    taxShippingInfoText: "Inkl. MwSt. / Exkl. Versandkosten",
    taxFreeShippingInfoText: "Inkl. MwSt. / Versandkostenfrei",
    bundleItemsTotal: "Statt {{amount}} bei Einzelkauf",
    bundleSaving: "Sie sparen {{amount}}",
    freeShipping: "Versandkostenfrei",
    cartButton: {
      addToCart: "In den Warenkorb",
      addedToCart: "Im Warenkorb",
      addToCartShort: "Hinzufügen",
      addedToCartShort: "Hinzugefügt",
      ariaAddToCart: "{qty} {title} in den Warenkorb legen",
    },
    states: {
      active:  "Verfügbar",
      comingSoon: "Demnächst",
      soldOut:   "Ausverkauft",
      unavailable: "Derzeit nicht erhältlich",
      archived:  "Nicht verfügbar",
    },
    price: {
      regular: "Statt",
      now: "Jetzt",
      percentOff: "−{{percent}} %",
      amountOff: "−{{amount}}",
    },
    badges: {
      discount: "Aktion",
    },
    discountHint: {
      minQuantity: "Ab {{count}} Stück: {{title}} {{off}}",
      minQuantityWine: "Ab {{count}} Flaschen: {{title}} {{off}}",
      minSubtotal: "Ab {{amount}} Bestellwert: {{title}} {{off}}",
    },
    variants: "Varianten",
    ariaVariants: "Produktvarianten",
    wine: {
      volume:          "Inhalt",
      vintage:         "Jahrgang",
      color:           "Farbe",
      type:            "Typ",
      alcohol:         "Alkohol",
      tartaricAcid:    "Gesamtsäure",
      freeSulfur:      "Freie Schwefelsäure",
      residualSugar:   "Restzucker",
      totalSulfur:     "Gesamte Schwefelsäure",
      phValue:         "pH-Wert",
      histamine:       "Histamin",
      // list labels: pass { count } for the plural (base key = the form without count)
      varietals:       "Rebsorte",
      varietals_other: "Rebsorten",
      cuvee: "Cuvée",
      classifications: "Klassifikation",
      classifications_other: "Klassifikationen",
      qualityGrades:   "Qualitätsstufe",
      qualityGrades_other: "Qualitätsstufen",
      certificates:    "Zertifikate",
      certificates_one: "Zertifikat",
      terroir:         "Gebiet",
      soils:           "Boden",
      soils_other:     "Böden",
      awards:          "Auszeichnungen",
      awards_one:      "Auszeichnung",
      factsheet:       "Datenblatt",
      elabel:          "Nährwerte",
    },
    allProducts: "Alle Produkte",

    // description: "Beschreibung",
    // randomProducts: "Zufällige Produkte",
    // relatedProducts: "Ähnliche Produkte",
    // otherProducts: "Andere Produkte",
    // categories: "Kategorien",
    // stock: "Verfügbarkeit",
    // shippingDuration: "Lieferzeit: 2-3 Werktage",
  },
  filters: {
    vintage: "Jahrgang",
    varietal: "Rebsorte",
    color: "Farbe",
    flavor: "Geschmack",
    classification: "Klassifikation",
    qualityGrade: "Qualitätsstufe",
    volume: "Flaschengröße",
    price: "Preis",
    priceMin: "Mindestpreis",
    priceMax: "Höchstpreis",
    category: "Kategorie",
    label: "Filtern",
    reset: "Filter zurücksetzen",
    close: "Filter schließen",
    showResults: "Ergebnisse anzeigen",
    results: "{count} Produkte",
  },
  gallery: {
    thumbnail: "Bild",
    carousel: "Bildergalerie",
    slide: "Bild",
    pause: "Automatisches Abspielen pausieren",
    play: "Automatisches Abspielen fortsetzen",
    view: "Galerie ansehen",
    close: "Schließen",
    previous: "Vorheriges Bild",
    next: "Nächstes Bild",
    position: "Bild {current} von {total}",
    download: "Download",
  },
  categories: {
    title: "Shop-Kategorien",
    ariaTitle: "Shop-Kategorien",
  },
  products: {
    title: "Produkte",
    ariaTitle: "Produkte",
    view: {
      list: 'Liste',
      grid: 'Kacheln',
    },
  },

  // general: {
  //   retry: "Erneut versuchen",
  //   back: 'Zurück',
  //   skipText: 'Zum Hauptinhalt springen',
  //   toc: 'Inhaltsverzeichnis',
  //   skipToc: 'Inhaltsverzeichnis überspringen',
  //   isLoading: 'Wird geladen',
  //   registerNew: 'Neu registrieren',
  //   register: 'Registrieren',
  //   loginHeadline: 'Anmeldung',
  //   closeLogin: 'Anmeldung schließen',
  //   login: 'Anmelden',
  //   logout: 'Abmelden',
  //   loggingIn: 'Anmelden ...',
  //   loggingOut: 'Abmelden ...',
  //   goToLogin: 'Zur Anmeldung',
  //   forgotPassword: 'Passwort vergessen?',
  //   areYouNew: 'Neu hier?',
  //   serviceError: {
  //     title: 'Servicefehler',
  //     contactSupport: 'Email an Support schicken',
  //   },
  // },
  // customerCenter: {
  //   title: "Kundencenter",
  //   ariaCloseCustomerCenter: "Kundencenter schließen",
  //   yourOrders: "Deine Bestellungen",
  // },
  search: {
    placeholder: "Suchen...",
    noResults: "Keine Ergebnisse",
    close: "Suche schließen",
  },
  // footer: {
  //   contact: "Kontakt",
  // },
  // user: {
  // },
  // orders: {
  //   empty: "Du hast noch keine Bestellungen gemacht.",
  //   detailsHeader: "Bestelldetails",
  //   orderNumber: "Bestellnummer",
  //   orderDate: "Datum",
  //   orderStatus: "Status",
  // },
  checkout: {
    shippingInfo: 'Lieferländer, Versandkosten und Zahlungsarten: <a href="{{url}}">Versand & Zahlung</a>',
    confirmations: {
      terms: 'Ich habe die <a href="{{url}}">AGB</a> gelesen und stimme ihnen zu.',
      withdrawalPolicy: 'Ich habe die <a href="{{url}}">Widerrufsbelehrung</a> zur Kenntnis genommen.',
      age: "Ich bestätige, dass ich mindestens 18 Jahre alt bin.",
    },
    sections: {
      contact: "Kontakt",
      delivery: "Lieferung",
      billing: "Rechnungsadresse",
      payment: "Zahlung",
      shippingMethod: "Versand",
      summary: "Zusammenfassung",
      coupon: "Rabattcode",
    },
    subtotal: "Zwischensumme",
    shipping: "Versand",
    pickup: "Abholung",
    // Delivery or pickup choice. Single-brace placeholders are filled in by the checkout script.
    fulfillment: {
      legend: "Versand oder Abholung",
      delivery: "Versand",
      free: "kostenlos",
      readyIn: "Abholbereit in: {time}",
      holdPeriod: "Wir bewahren Ihre Bestellung ab unserer Benachrichtigung {days} Tage für Sie auf.",
      deliveryUnavailable: "Versand in dieses Land ist nicht möglich – Abholung ausgewählt.",
      deliveryUnavailableShort: "Versand in dieses Land ist nicht möglich.",
      pickupSelected: "Abholung ausgewählt. Die Adresse ist jetzt Ihre Rechnungsadresse.",
      deliverySelected: "Versand ausgewählt.",
    },
    total: "Gesamt",
    vat: "MwSt.",
    vatExempt: "Steuerfrei",
    freeShipping: "Kostenloser Versand",
    cartEmpty: "Ihr Warenkorb ist leer.",
    loading: "Wird geladen...",
    error: "Ein Fehler ist aufgetreten. Bitte versuchen Sie es erneut.",
    serviceError: "Ein technischer Fehler ist aufgetreten. Bitte versuchen Sie es später erneut oder kontaktieren Sie den Support.",
    serviceErrorContact: "Support kontaktieren",
    changes: {
      intro: "Ihr Warenkorb wurde aktualisiert:",
      removed: "{title} ist nicht mehr erhältlich und wurde aus dem Warenkorb entfernt.",
      price: "Der Preis von {title} hat sich geändert: {from} → {to}.",
      quantity: "Von {title} sind nur noch {quantity} verfügbar.",
      contents: "Der Inhalt von {title} hat sich geändert: {contents}.",
      reconfirm: "Bitte prüfen Sie die Bestellung und bestätigen Sie erneut.",
    },
    available: "verfügbar",
    orDivider: "oder",
    discount: "Rabatt",
    coupon: {
      label: "Rabattcode",
      placeholder: "Code eingeben",
      apply: "Einlösen",
      remove: "Entfernen",
      applied: "Eingelöst",
      error: {
        fallback: "Rabattcode konnte nicht eingelöst werden",
        notFound: "Rabattcode nicht gefunden",
        disabled: "Dieser Rabattcode ist nicht mehr aktiv",
        expired: "Dieser Rabattcode ist abgelaufen",
        notYet: "Dieser Rabattcode ist noch nicht gültig",
        exhausted: "Dieser Rabattcode hat sein Einlöselimit erreicht",
        belowMinimum: "Der Warenkorb-Wert liegt unter dem Mindestwert für diesen Code",
        notApplicable: "Dieser Rabattcode gilt für keinen Artikel im Warenkorb",
        limitPerEmail: "Dieser Rabattcode wurde mit dieser E-Mail-Adresse schon eingelöst",
        belowMinQuantity: "Für diesen Rabattcode sind zu wenige passende Artikel im Warenkorb",
        notCombinable: "Nicht mit Aktion „{title}“ kombinierbar",
      },
      notDiscounted: "Nicht rabattiert: {items}",
    },
  },
  ageGate: {
    title:       "Sind Sie mindestens {{age}} Jahre alt?",
    text:        "Um diesen Shop zu betreten, müssen Sie das gesetzliche Mindestalter für den Kauf von Alkohol erreicht haben.",
    confirm:     "Ja, ich bin mindestens {{age}}",
    deny:        "Nein, ich bin jünger",
    note:        "Mit der Bestätigung akzeptieren Sie, dass wir Ihre Angabe lokal in Ihrem Browser speichern.",
    deniedText:  "Sie müssen mindestens {{age}} Jahre alt sein, um diesen Shop nutzen zu können.",
  },
  staticPages: {
    errorPage: {
      title: "Ich kann diese Seite nicht finden!",
      description: "404 - Ich kann diese Seite nicht finden! Bitte versuchen Sie, die Startseite zu besuchen. Bitte lassen Sie mich wissen, wenn weitere Fehler auftreten!",
      goToHomepage: "Am besten versuchen Sie es mit der <a href='/{{ url }}/'>Startseite!</a>",
      contactSupport: "Bitte lassen Sie mich wissen, wenn weitere Fehler auftreten, damit ich sie korrigieren kann: <a href='mailto:{{ email }}'>{{ email }}</a>"
    },
    userLogin: {
      title: "Anmeldung",
      description: "Benutzer anmelden",
    },
    userRegistration: {
      title: "Registrierung",
      description: "Benutzer registrieren",
      info: "Nach dem Registrieren senden wir Ihnen per E-Mail einen Link zu, mit dem Sie Ihren Account aktivieren können.",
    },
    userRegistrationSuccess: {
      title: "Danke!",
      description: "Danke für's registrieren",
      info: "Sie bekommen in Kürze eine E-Mail, um Ihren Account zu aktivieren.",
    },
    userConfirm: {
      title: "Benutzerkonto bestätigen",
      description: "Bestätigung des Benutzerkontos",
    },
    userConfirmSuccess: {
      title: "Willkommen!",
      description: "Benutzer erfolgreich bestätigt",
      info: "Ihr Kundenkonto wurde erfolgreich aktiviert. Viel Spaß beim Einkaufen!",
    },
    userRecover: {
      title: "Passwort zurücksetzen",
      description: "Passwort für Ihren Account zurücksetzen",
      info: "Bitte geben Sie Ihre E-Mail-Adresse an, mit der Sie sich bei uns registriert haben. Wir senden Ihnen dann einen Link, mit dem Sie ein neues Passwort festlegen können."
    },
    userRecoverSuccess: {
      title: "Passwort zurückgesetzt",
      description: "Passwort wurde erfolgreich zurückgesetzt",
      info: "Sie bekommen in Kürze eine E-Mail mit einem Link zum Zurücksetzen Ihres Passworts.",
    },
    userReset: {
      title: "Passwort ändern",
      description: "Passwort ändern",
    },
    userResetSuccess: {
      title: "Super!",
      description: "Passwort erfolgreich geändert",
      info: "Ihr Passwort wurde erfolgreich geändert.",
    },
    newsletterConfirm: {
      title: "Newsletter bestätigen",
      description: "Newsletter-Anmeldung bestätigen",
      info: "Bitte bestätigen Sie mit einem Klick, dass Sie unseren Newsletter erhalten möchten.",
    },
    newsletterConfirmSuccess: {
      title: "Anmeldung bestätigt!",
      description: "Newsletter-Anmeldung bestätigt",
      info: "Vielen Dank! Sie erhalten ab sofort unseren Newsletter.",
    },
    newsletterUnsubscribe: {
      title: "Newsletter abbestellen",
      description: "Vom Newsletter abmelden",
      info: "Schade, dass Sie gehen. Klicken Sie unten, um sich von unserem Newsletter abzumelden.",
    },
    newsletterUnsubscribeSuccess: {
      title: "Abgemeldet",
      description: "Erfolgreich vom Newsletter abgemeldet",
      info: "Sie wurden von unserem Newsletter abgemeldet und erhalten keine weiteren E-Mails.",
    },
    userOrders: {
      title: "Bestellungen",
      description: "Ihre Bestellungen",
    },
    orderThankYou: {
      title: "Bestellung abgeschlossen",
      description: "Vielen Dank für Ihre Bestellung!",
      heading: "Vielen Dank für Ihre Bestellung!",
      headingNamed: "Vielen Dank für Ihre Bestellung, {{name}}!",
      text: "Sobald Ihre Bestellung bei uns eingegangen ist, erhalten Sie eine Bestätigung per E-Mail.",
      succeeded: "Ihre Bestellung ist bei uns eingegangen. Eine Bestätigung mit Ihrer Bestellnummer erhalten Sie per E-Mail.",
      succeededEmail: "Ihre Bestellung ist bei uns eingegangen. Eine Bestätigung mit Ihrer Bestellnummer ist unterwegs an {{email}}.",
      processing: "Ihre Zahlung wird noch verarbeitet. Sobald sie bei uns eingegangen ist, erhalten Sie eine Bestätigung per E-Mail – das kann einige Werktage dauern.",
      processingEmail: "Ihre Zahlung wird noch verarbeitet. Sobald sie bei uns eingegangen ist, erhalten Sie eine Bestätigung an {{email}} – das kann einige Werktage dauern.",
      summary: "Ihre Bestellung",
      orderNumber: "Bestellnummer",
      delivery: "Lieferung",
      pickup: "Abholung",
      nextStepsTitle: "Wie geht es weiter?",
      nextSteps: "Sobald Ihre Bestellung versendet wird, schicken wir Ihnen eine Versandbestätigung per E-Mail.",
      nextStepsPickup: "Die Adresse und die Hinweise zur Abholung finden Sie auch in Ihrer Bestellbestätigung.",
      nextStepsPickupReadyLater: "Sobald Ihre Bestellung abholbereit ist, benachrichtigen wir Sie per E-Mail.",
      nextStepsAgeRestricted: "Bitte beachten Sie: Wir liefern nur an Personen ab 18 Jahren. Bei der Zustellung kann ein Altersnachweis verlangt werden.",
      withdraw: "Vertrag widerrufen",
    },
    checkout: {
      title: "Kasse",
      description: "Bestellung bezahlen",
    },
    orderWithdraw: {
      title: "Vertrag widerrufen",
      description: "Widerruf eines Vertrags erklären",
      info: "Sie können Ihre Bestellung innerhalb von 14 Tagen widerrufen. Bitte geben Sie Ihren Namen, Ihre Bestellnummer und die bei der Bestellung verwendete E-Mail-Adresse an.",
    },
    orderWithdrawSuccess: {
      title: "Widerruf erhalten",
      description: "Ihr Widerruf ist bei uns eingegangen",
      info: "Wir haben Ihren Widerruf erhalten und Ihnen eine Bestätigung per E-Mail geschickt.",
    },
  },
  forms: {
    errors: {
      service: "Ein technischer Fehler ist aufgetreten. Bitte versuchen Sie es später erneut.",
      rateLimited: "Zu viele Anfragen. Bitte versuchen Sie es in einer Minute erneut.",
    },
    fields: {
      email: {
        label: "Email",
        errorMessage: "Bitte geben Sie eine gültige E-Mail Adresse ein.",
      },
      password: {
        label: "Passwort",
        errorMessage: "Das Passwort muss mindestens eine Zahl, einen Groß- und Kleinbuchstaben sowie mindestens 8 oder mehr Zeichen enthalten",
        validationChecklist: {
          numbers: "Mindestens eine Zahl",
          length: "8 oder mehr Zeichen",
          letters: "Klein- und Großbuchstaben"
        }
      },
      prename: {
        label: "Vorname",
        errorMessage: "Vorname darf nicht leer sein",
      },
      lastname: {
        label: "Nachname",
        errorMessage: "Nachname darf nicht leer sein",
      },
      street: {
        label: "Straße",
        errorMessage: "Straße darf nicht leer sein",
      },
      streetnumber: {
        label: "Hausnummer",
        errorMessage: "Hausnummer darf nicht leer sein",
      },
      line2: {
        label: "Adresszusatz (optional)",
      },
      state: {
        label: "Bundesland (optional)",
      },
      city: {
        label: "Ort/Stadt",
        errorMessage: "Ort/Stadt darf nicht leer sein",
      },
      zip: {
        label: "PLZ",
        errorMessage: "Postleitzahl darf nicht leer sein",
        errorMessageFormat: "Ungültige Postleitzahl",
      },
      country: {
        label: "Land",
        errorMessage: "Land darf nicht leer sein",
        none: "Land auswählen",
      },
      phone: {
        label: "Telefon",
        labelOptional: "Telefon (optional)",
        errorMessage: "Telefonnummer darf nicht leer sein",
      },
      name: {
        label: "Name",
        errorMessage: "Bitte geben Sie Ihren Namen ein.",
        errorMessageNoLinks: "Bitte keine Links oder Webadressen eingeben (höchstens 100 Zeichen).",
      },
      website: {
        label: "Webseite (bitte leer lassen)",
      },
      orderNumber: {
        label: "Bestellnummer",
        errorMessage: "Bitte geben Sie Ihre Bestellnummer ein.",
      },
      reason: {
        label: "Grund / betroffene Artikel (optional)",
      },
      registerForNewsletter: {
        label: "Newsletter abonnieren",
        privacyNotice: 'Mit der Anmeldung stimmen Sie unserer <a href="{{url}}">Datenschutzerklärung</a> zu.',
      },
      captcha: {
        errorMessage: "Bitte lösen Sie das Captcha, um fortzufahren.",
      }
    },
    userLogin: {
      submit: {
        text: "Anmelden",
        loadingText: "Anmelden ...",
      }
    },
    userRegistration: {
      submit: {
        text: "Registrieren",
        loadingText: "Laden ...",
      }
    },
    userRecover: {
      submit: {
        text: "Passwort neu vergeben",
        loadingText: "Laden ...",
      }
    },
    orderWithdraw: {
      submit: {
        text: "Widerruf bestätigen",
        loadingText: "Wird gesendet ...",
      }
    },
    userReset: {
      submit: {
        text: "Passwort speichern",
        loadingText: "Passwort wird gespeichert ...",
      }
    },
    checkout: {
      submit: {
        text: "Zahlungspflichtig bestellen",
        loadingText: "Laden ...",
      },
      useShippingAsBilling: "Versandadresse auch als Rechnungsadresse verwenden",
    },
    userConfirm: {
      submit: {
        text: "Account bestätigen",
        loadingText: "Account wird bestätigt ...",
      }
    },
    newsletter: {
      trigger: "Newsletter abonnieren",
      close: "Schließen",
      intro: "Bleiben Sie auf dem Laufenden und abonnieren Sie unseren Newsletter.",
      privacyNotice: 'Mit der Anmeldung stimmen Sie unserer <a href="{{url}}">Datenschutzerklärung</a> zu. Sie können sich jederzeit wieder abmelden.',
      successNotice: "Fast geschafft! Falls Sie noch nicht angemeldet sind, erhalten Sie in Kürze eine E-Mail mit einem Bestätigungslink.",
      submit: {
        text: "Anmelden",
        loadingText: "Wird gesendet ...",
      }
    },
    newsletterConfirm: {
      submit: {
        text: "Anmeldung bestätigen",
        loadingText: "Wird bestätigt ...",
      }
    },
    newsletterUnsubscribe: {
      submit: {
        text: "Abmeldung bestätigen",
        loadingText: "Wird abgemeldet ...",
      }
    },
    userOrders: {
      submit: {
        text: "Bestellungen laden",
        loadingText: "Bestellungen werden geladen ...",
      }
    },
  },
  shippingInfo: {
    paymentHeading: "Zahlung",
    shippingHeading: "Versand",
    type: "Art",
    types: { delivery: "Lieferung", pickup: "Abholung" },
    deliveryTime: "Lieferzeit",
    countries: "Lieferländer",
    pickupFee: "Gebühr",
    pickupAddress: "Abholadresse",
    pickupReadyTime: "Abholbereit in",
    pickupHoldPeriod: "Abholfrist",
    pickupHoldDays: "{{days}} Tage ab unserer Benachrichtigung",
    free: "kostenlos",
    freeShipping: "Versandkostenfrei",
    freeShippingFrom: "ab einem Bestellwert von {{amount}}",
    productFreeShipping: "Als versandkostenfrei gekennzeichnete Produkte machen die ganze Bestellung versandkostenfrei.",
    packagingCaption: "Versandkosten für Wein ({{volume}} Flaschen), je Karton",
    packagingShared: "{{count}} Flaschen à {{volume}} zählen als eine Flasche.",
    package: "Karton",
    packageCount_one: "für {{count}} Flasche",
    packageCount_other: "für {{count}} Flaschen",
    ratesCaption: "Versandkosten nach Gewicht",
    ratesCaptionOther: "Versandkosten für weitere Artikel nach Gewicht",
    weight: "Gewicht",
    price: "Preis",
    upTo: "bis {{weight}} kg",
    anyWeight: "jedes Gewicht",
    pricesGross: "Alle Preise inkl. MwSt.",
    legalGuarantee: "Gesetzliche Gewährleistung",
  },
  // Generated privacy policy (privacyPolicyModule, shared/privacy-policy.ts). Art. 13 GDPR; one
  // block per processing, rendered only when the shop runs it. {{provider}} = linked provider name.
  privacyPolicy: {
    consentButton: "Cookie-Einstellungen ändern",
    missing: "Datenschutzerklärung kann nicht erzeugt werden – fehlende Einstellungen: {{fields}}. (Nur in der Vorschau sichtbar.)",
    updated: "Stand: {{date}}",
    controller: {
      heading: "Verantwortlicher",
      text: "Verantwortlich für die Verarbeitung Ihrer personenbezogenen Daten auf dieser Website ist {{company}}, {{address}}, E-Mail: {{email}}. Bei Fragen zum Datenschutz erreichen Sie uns unter dieser Adresse.",
      dpo: "Unsere Datenschutzbeauftragte bzw. unseren Datenschutzbeauftragten erreichen Sie unter: {{dpo}}",
    },
    overview: {
      textTracking: "Wir verarbeiten nur die Daten, die für den Betrieb dieser Website nötig sind. Nur mit Ihrer Einwilligung messen wir außerdem, wie die Website genutzt wird (siehe „Einwilligung und Cookies“). Wir verwenden keine Social-Media-Plugins. Im Folgenden erklären wir, welche Daten wir wofür verarbeiten, an wen sie gehen und wie lange wir sie speichern.",
      textShopTracking: "Wir verarbeiten nur die Daten, die für den Betrieb dieser Website und – soweit Sie bestellen – für die Abwicklung Ihrer Bestellung nötig sind. Nur mit Ihrer Einwilligung messen wir außerdem, wie die Website genutzt wird (siehe „Einwilligung und Cookies“). Wir verwenden keine Social-Media-Plugins. Im Folgenden erklären wir, welche Daten wir wofür verarbeiten, an wen sie gehen und wie lange wir sie speichern.",
      heading: "Überblick",
      textShop: "Wir verarbeiten nur die Daten, die für den Betrieb dieser Website und – soweit Sie bestellen – für die Abwicklung Ihrer Bestellung nötig sind. Wir verwenden keine Analyse- oder Tracking-Werkzeuge, keine Werbe-Cookies und keine Social-Media-Plugins. Im Folgenden erklären wir, welche Daten wir wofür verarbeiten, an wen sie gehen und wie lange wir sie speichern.",
      text: "Wir verarbeiten nur die Daten, die für den Betrieb dieser Website nötig sind. Wir verwenden keine Analyse- oder Tracking-Werkzeuge, keine Werbe-Cookies und keine Social-Media-Plugins. Im Folgenden erklären wir, welche Daten wir wofür verarbeiten, an wen sie gehen und wie lange wir sie speichern.",
    },
    hosting: {
      heading: "Hosting und Server-Protokolle",
      text: "Diese Website wird bei {{provider}} gehostet. Bei jedem Aufruf verarbeitet Netlify technisch notwendige Daten: IP-Adresse, Datum und Uhrzeit, aufgerufene Adresse, Referrer und Browser-Kennung (User-Agent). Das ist nötig, um die Website auszuliefern, ihre Sicherheit zu gewährleisten (z. B. Abwehr von Angriffen, Begrenzung von Anfragen je IP-Adresse) und Fehler zu finden. Rechtsgrundlage ist unser berechtigtes Interesse an einem sicheren und stabilen Betrieb (Art. 6 Abs. 1 lit. f DSGVO).",
      retention: "Die Zugriffsprotokolle werden höchstens 30 Tage gespeichert, Protokolle unserer Server-Funktionen höchstens 7 Tage; diese enthalten keine Namen, Adressen oder E-Mail-Adressen. Netlify verarbeitet die Daten als Auftragsverarbeiter in den USA; die Übermittlung ist durch den Angemessenheitsbeschluss der EU-Kommission für das EU-US Data Privacy Framework abgesichert, dem Netlify angehört.",
    },
    content: {
      heading: "Inhalte und Bilder",
      text: "Die Inhalte dieser Website verwalten wir mit {{provider}}. Bilder werden direkt von Sanitys Bildserver (cdn.sanity.io) geladen; dabei erhält Sanity Ihre IP-Adresse und die Browser-Kennung. Rechtsgrundlage ist unser berechtigtes Interesse an einer schnellen und zuverlässigen Bereitstellung der Bilder (Art. 6 Abs. 1 lit. f DSGVO). Sanity verarbeitet die Daten als Auftragsverarbeiter, auch in den USA; die Übermittlung ist durch EU-Standardvertragsklauseln abgesichert.",
    },
    orders: {
      heading: "Bestellungen",
      text: "Wenn Sie bestellen, verarbeiten wir Ihren Namen, Ihre E-Mail-Adresse, die Rechnungsadresse und, bei Versand, die Lieferadresse, falls angegeben Ihre Telefonnummer, die bestellten Artikel und den Zahlungsstatus, um den Vertrag zu erfüllen (Art. 6 Abs. 1 lit. b DSGVO) und unsere gesetzlichen Aufbewahrungspflichten zu erfüllen (Art. 6 Abs. 1 lit. c DSGVO). Die Bestelldaten speichern wir bei {{provider}} (Auftragsverarbeiter). Bestellungen bewahren wir sieben Jahre ab Ende des Kalenderjahres auf (§ 132 BAO). Daten eines begonnenen, aber nicht bezahlten Bestellvorgangs löschen wir nach {{days}} Tagen.",
      carrier: "Für den Versand geben wir Ihren Namen und die Lieferadresse an das beauftragte Paketdienstleistungsunternehmen weiter, das sie als eigener Verantwortlicher verarbeitet (Art. 6 Abs. 1 lit. b DSGVO). Ihre E-Mail-Adresse geben wir nicht weiter.",
    },
    payment: {
      heading: "Zahlung",
      text: "Zahlungen wickeln wir über {{provider}} (Stripe Payments Europe Ltd., Irland) ab. Dafür erhält Stripe die Zahlungsdaten, die Sie im Zahlungsformular eingeben, sowie Name, E-Mail-Adresse, Betrag, IP-Adresse und Geräteinformationen. Wir selbst sehen keine vollständigen Karten- oder Kontodaten. Rechtsgrundlage ist die Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO).",
      fraud: "Zur Verhinderung von Betrug prüft Stripe Zahlungen automatisiert und verarbeitet Daten dafür sowie zur Erfüllung eigener gesetzlicher Pflichten als eigener Verantwortlicher (Art. 6 Abs. 1 lit. c und f DSGVO). Stripe kann Daten an die Stripe, Inc. in den USA übermitteln (EU-US Data Privacy Framework). Auf der Bestellseite setzt Stripe die Cookies __stripe_mid und __stripe_sid zur Betrugserkennung; sie sind für eine sichere Zahlung unbedingt erforderlich. Wie lange Stripe Daten speichert, regelt die Datenschutzerklärung von Stripe.",
      wallets: "Wenn Sie mit Apple Pay oder Google Pay bezahlen, verarbeiten zusätzlich Apple bzw. Google Daten zur Zahlung nach ihren eigenen Datenschutzbestimmungen.",
    },
    email: {
      heading: "E-Mail-Versand",
      text: "E-Mails wie Bestellbestätigungen, Versandinformationen und – soweit genutzt – Kontobestätigungen oder Newsletter-Bestätigungen versenden wir über {{provider}}. Dafür erhält der Dienst Ihre E-Mail-Adresse und den Inhalt der E-Mail. Rechtsgrundlage ist die Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO) bzw. Ihre Einwilligung beim Newsletter.",
      textNoShop: "E-Mails wie Kontobestätigungen oder Newsletter-Bestätigungen versenden wir über {{provider}}. Dafür erhält der Dienst Ihre E-Mail-Adresse und den Inhalt der E-Mail. Rechtsgrundlage ist die Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO) bzw. Ihre Einwilligung beim Newsletter.",
      textNewsletterOnly: "E-Mails wie Newsletter-Bestätigungen versenden wir über {{provider}}. Dafür erhält der Dienst Ihre E-Mail-Adresse und den Inhalt der E-Mail. Rechtsgrundlage ist Ihre Einwilligung (Art. 6 Abs. 1 lit. a DSGVO).",
      resend: "Der Dienst ist unser Auftragsverarbeiter; die Daten werden in den USA verarbeitet (EU-US Data Privacy Framework). Versandprotokolle werden beim Dienst nur für begrenzte Zeit gespeichert.",
      mailgunEu: "Der Dienst ist unser Auftragsverarbeiter; die Daten werden in der EU verarbeitet. Versandprotokolle werden beim Dienst nur für begrenzte Zeit gespeichert.",
      brevo: "Der Dienst ist unser Auftragsverarbeiter; die Daten werden in der EU verarbeitet. Versandprotokolle werden beim Dienst nur für begrenzte Zeit gespeichert.",
      mailgunUs: "Der Dienst ist unser Auftragsverarbeiter; die Daten werden in den USA verarbeitet (EU-Standardvertragsklauseln). Versandprotokolle werden beim Dienst nur für begrenzte Zeit gespeichert.",
    },
    withdrawal: {
      heading: "Online-Widerruf",
      text: "Wenn Sie über unser Formular vom Vertrag zurücktreten, verarbeiten wir Bestellnummer, E-Mail-Adresse, Ihre Erklärung und deren Zeitpunkt, um den Widerruf zu bearbeiten und Ihnen den Eingang zu bestätigen (Art. 6 Abs. 1 lit. c DSGVO in Verbindung mit dem FAGG). Wir speichern diese Daten zusammen mit der Bestellung.",
    },
    orderSystem: {
      heading: "Warenwirtschaft und Rechnungen",
      text: "Für Rechnungsstellung, Buchhaltung und Versandabwicklung liest unser Warenwirtschaftssystem wineNET die Bestelldaten (Name, E-Mail-Adresse, Adressen, Artikel, Beträge) ab. Anbieter ist die {{provider}}, Reitschulgasse 19, 7093 Jois, Österreich; sie verarbeitet die Daten als Auftragsverarbeiter in unserem Auftrag. Rechtsgrundlage sind die Vertragserfüllung und unsere gesetzlichen Pflichten (Art. 6 Abs. 1 lit. b und c DSGVO).",
    },
    account: {
      heading: "Kundenkonto",
      text: "Wenn Sie ein Kundenkonto anlegen, speichern wir Ihre E-Mail-Adresse, Ihren Namen und die Angaben aus dem Registrierungsformular, damit Sie sich anmelden und Ihre Daten verwalten können (Art. 6 Abs. 1 lit. b DSGVO). Anmeldung und Konten verwalten wir über {{provider}} (Auftragsverarbeiter; Übermittlungen in die USA auf Grundlage der EU-Standardvertragsklauseln). Für die Anmeldung setzen wir die Cookies sb_access_token und sb_refresh_token; sie sind dafür unbedingt erforderlich. Ihr Konto und diese Daten löschen wir, wenn Sie das Konto löschen lassen; Bestellungen bleiben für die gesetzliche Aufbewahrungsfrist erhalten.",
      textNoShop: "Wenn Sie ein Kundenkonto anlegen, speichern wir Ihre E-Mail-Adresse, Ihren Namen und die Angaben aus dem Registrierungsformular, damit Sie sich anmelden und Ihre Daten verwalten können (Art. 6 Abs. 1 lit. b DSGVO). Anmeldung und Konten verwalten wir über {{provider}} (Auftragsverarbeiter; Übermittlungen in die USA auf Grundlage der EU-Standardvertragsklauseln). Für die Anmeldung setzen wir die Cookies sb_access_token und sb_refresh_token; sie sind dafür unbedingt erforderlich. Ihr Konto und diese Daten löschen wir, wenn Sie das Konto löschen lassen.",
    },
    newsletter: {
      heading: "Newsletter",
      text: "Wenn Sie unseren Newsletter abonnieren, speichern wir Ihre E-Mail-Adresse auf Grundlage Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Die Anmeldung wird erst wirksam, wenn Sie den Link in unserer Bestätigungs-E-Mail anklicken (Double-Opt-in); dafür speichern wir einen Bestätigungscode und den Zeitpunkt. Sie können die Einwilligung jederzeit widerrufen – über den Abmeldelink in jedem Newsletter oder per E-Mail an uns. Danach löschen wir Ihre Adresse aus dem Verteiler. Die Daten liegen bei {{provider}}, der Versand erfolgt über den unter „E-Mail-Versand“ genannten Dienst.",
    },
    captcha: {
      heading: "Spamschutz",
      text: "Um Formulare ({{forms}}) vor automatisiertem Missbrauch zu schützen, verwenden wir {{provider}} (Intuition Machines, Inc., USA). hCaptcha erhält dabei Ihre IP-Adresse und Merkmale Ihres Browsers und Geräts, um zu prüfen, ob die Eingabe von einem Menschen stammt. hCaptcha wird erst geladen, wenn ein solches Formular angezeigt wird. Rechtsgrundlage ist unser berechtigtes Interesse am Schutz vor Spam und Missbrauch (Art. 6 Abs. 1 lit. f DSGVO). Die Übermittlung in die USA ist durch das EU-US Data Privacy Framework abgesichert.",
      forms: { register: "Registrierung", recover: "Passwort vergessen", newsletter: "Newsletter" },
    },
    vinofact: {
      heading: "Eingebundene Inhalte",
      text: "Auf Produktseiten zeigen wir Weinbilder (z. B. Flaschenfotos) von vinofact, die direkt von dessen Server (i.vinofact.com) geladen werden. Dabei erhält der Anbieter Ihre IP-Adresse und die Browser-Kennung. Rechtsgrundlage ist unser berechtigtes Interesse an vollständigen Produktinformationen (Art. 6 Abs. 1 lit. f DSGVO). Anbieter ist {{provider}}, Dr. Hoyosstraße 12, 4311 Schwertberg, Österreich.",
    },
    consent: {
      heading: "Einwilligung und Cookies",
      text: "Beim ersten Besuch fragen wir Sie in einem Hinweisfenster, ob Sie der Statistik zustimmen. Bevor Sie zustimmen, laden wir nichts von Google. Ihre Auswahl speichern wir in Ihrem Browser für zwölf Monate; danach fragen wir erneut. Rechtsgrundlage für die Statistik ist Ihre Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 165 Abs. 3 TKG 2021). Sie können sie jederzeit mit Wirkung für die Zukunft widerrufen oder ändern, mit der Schaltfläche unten oder unter „Cookie-Einstellungen“ in der Fußzeile.",
      textMarketing: "Beim ersten Besuch fragen wir Sie in einem Hinweisfenster, ob Sie der Statistik und dem Marketing zustimmen; beides können Sie getrennt wählen. Bevor Sie zustimmen, laden wir nichts von Google oder Werbeanbietern. Ihre Auswahl speichern wir in Ihrem Browser für zwölf Monate; danach fragen wir erneut. Rechtsgrundlage ist Ihre Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 165 Abs. 3 TKG 2021). Sie können sie jederzeit mit Wirkung für die Zukunft widerrufen oder ändern, mit der Schaltfläche unten oder unter „Cookie-Einstellungen“ in der Fußzeile.",
    },
    analytics: {
      heading: "Google Tag Manager und Google Analytics",
      text: "Wenn Sie der Statistik zustimmen, laden wir den Google Tag Manager und darüber Google Analytics 4 von Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland. Google Analytics setzt Cookies (z. B. „_ga“) und verarbeitet Geräte- und Browserdaten, die aufgerufenen Seiten und Ihre IP-Adresse; diese wird nur zur ungefähren Standortbestimmung verwendet und nicht gespeichert. Wir erhalten daraus Statistiken über die Nutzung der Website. Rechtsgrundlage ist Ihre Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Google kann Daten auch in den USA verarbeiten; die Übermittlung ist durch den Angemessenheitsbeschluss der EU-Kommission für das EU-US Data Privacy Framework abgesichert, dem Google angehört. Die Analysedaten werden höchstens 14 Monate gespeichert. Mehr dazu in den Datenschutzhinweisen von {{provider}}.",
    },
    advertising: {
      heading: "Werbung und Erfolgsmessung",
      text: "Wenn Sie dem Marketing zustimmen, laden wir über den Google Tag Manager Werbe-Tags. Sie messen, ob Besuche und Anfragen auf unsere Anzeigen zurückgehen, und können Ihnen auf anderen Websites passende Werbung zeigen. Dafür setzen die Anbieter Cookies und erhalten Ihre IP-Adresse sowie Geräte- und Browserdaten. Welche Anbieter wir einsetzen, beschreiben die folgenden Abschnitte. Rechtsgrundlage ist Ihre Einwilligung (Art. 6 Abs. 1 lit. a DSGVO).",
    },
    storage: {
      introTracking: "Ohne Ihre Einwilligung setzen wir keine Cookies zu Analyse- oder Werbezwecken. Darüber hinaus speichern wir nur, was für die von Ihnen genutzten Funktionen unbedingt erforderlich ist; dafür ist keine Einwilligung nötig (§ 165 Abs. 3 TKG 2021). Diese Daten bleiben in Ihrem Browser und werden nicht an uns übertragen:",
      outroTracking: "Sie können diese Daten jederzeit in den Einstellungen Ihres Browsers löschen. Cookies, die erst mit Ihrer Einwilligung oder für Zahlung und Kundenkonto gesetzt werden, sind in den jeweiligen Abschnitten beschrieben.",
      heading: "Cookies und Speicher im Browser",
      intro: "Wir setzen keine Cookies zu Analyse- oder Werbezwecken. Wir speichern nur, was für die von Ihnen genutzten Funktionen unbedingt erforderlich ist; dafür ist keine Einwilligung nötig (§ 165 Abs. 3 TKG 2021). Die Daten bleiben in Ihrem Browser und werden nicht an uns übertragen:",
      items: {
        consent: "Ihre Auswahl im Hinweisfenster zur Einwilligung (zwölf Monate),",
        cart: "Warenkorb und eingegebener Gutscheincode,",
        pendingPayment: "ein Hinweis auf eine laufende Zahlung, damit der Warenkorb danach geleert werden kann,",
        orderSnapshot: "eine Zusammenfassung Ihrer Bestellung für die Bestätigungsseite – nur bis Sie den Tab schließen,",
        ageGate: "Ihre Bestätigung des Mindestalters,",
        theme: "Ihre Auswahl von hellem oder dunklem Design,",
        search: "Ihre letzten Suchbegriffe.",
      },
      outro: "Sie können diese Daten jederzeit in den Einstellungen Ihres Browsers löschen.",
      outroCookies: "Sie können diese Daten jederzeit in den Einstellungen Ihres Browsers löschen. Cookies für Zahlung und Kundenkonto sind in den jeweiligen Abschnitten beschrieben.",
      none: "Wir setzen keine Cookies und speichern keine Daten in Ihrem Browser.",
      noneCookies: "Wir setzen keine Cookies zu Analyse- oder Werbezwecken. Cookies und Browserdaten für das Kundenkonto sind im jeweiligen Abschnitt beschrieben.",
    },
    required: {
      heading: "Pflichtangaben",
      text: "Für eine Bestellung benötigen wir Name, Rechnungsadresse und, bei Versand, Lieferadresse sowie Ihre E-Mail-Adresse; ohne diese Angaben können wir den Vertrag nicht abschließen oder erfüllen. Weitere Felder sind freiwillig.",
    },
    automated: {
      heading: "Automatisierte Entscheidungen",
      text: "Wir treffen keine ausschließlich automatisierten Entscheidungen und erstellen keine Profile.",
      stripe: "Stripe prüft Zahlungen automatisiert auf Betrug und kann eine Zahlung dabei ablehnen (siehe „Zahlung“); wenden Sie sich in diesem Fall an uns.",
    },
    rights: {
      heading: "Ihre Rechte",
      text: "Sie haben das Recht auf Auskunft über Ihre bei uns gespeicherten Daten (Art. 15 DSGVO), auf Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18) und Datenübertragbarkeit (Art. 20). Verarbeiten wir Daten auf Grundlage unseres berechtigten Interesses, können Sie dem widersprechen (Art. 21). Eine Einwilligung können Sie jederzeit mit Wirkung für die Zukunft widerrufen. Wenden Sie sich dazu an {{email}}.",
    },
    complaint: {
      heading: "Beschwerde",
      text: "Wenn Sie der Meinung sind, dass wir Ihre Daten nicht rechtmäßig verarbeiten, können Sie sich bei der Aufsichtsbehörde beschweren. In Österreich ist das die Datenschutzbehörde, Barichgasse 40–42, 1030 Wien, {{dsb}}.",
    },
  },
  withdrawalInstructions: {
    missing: "Widerrufsbelehrung kann nicht erzeugt werden – fehlende Einstellungen: {{fields}}. (Nur in der Vorschau sichtbar.)",
  },
  // Harmonised notice on the statutory warranty (FAGG Anhang II / Reg. (EU) 2025/1960) — official
  // wording, not editable: no informal variant.
  legalGuarantee: {
    // URL fragment of the full notice on the "Versand & Zahlung" page (id + checkout link)
    anchor: "gesetzliche-gewaehrleistung",
    compact: "Mindestens zwei Jahre gesetzliche Gewährleistung – mehr dazu",
    alt: "Gesetzliche Gewährleistung – harmonisierte Mitteilung der EU",
    text: "<p><strong>Gesetzliche Gewährleistung</strong></p><p><strong>Mindestens zwei Jahre gesetzliche Gewährleistung der Vertragsmäßigkeit</strong> für Waren, die in der Europäischen Union verkauft werden.</p><p>Verbraucherinnen und Verbraucher können ihre Rechte im Rahmen des gesetzlichen Gewährleistungsrechts geltend machen, z. B. wenn die Waren</p><ul><li>nicht der Beschreibung entsprechen,</li><li>nicht bestimmungsgemäß funktionieren.</li></ul><p><strong>Verkäufer haften</strong> für jede Vertragswidrigkeit, die zum Zeitpunkt der Lieferung der Waren bestand und innerhalb des Zeitraums der gesetzlichen Gewährleistung erkennbar wird. Verkäufer müssen in solchen Fällen Folgendes anbieten:</p><ul><li><strong>kostenlose Nachbesserung</strong> oder <strong>kostenlose Ersatzlieferung</strong>,</li><li>in bestimmten Fällen eine <strong>Preisminderung</strong> oder eine <strong>vollständige Erstattung des Kaufpreises</strong>.</li></ul><p>In einigen Ländern gilt ein längerer Zeitraum für die gesetzliche Gewährleistung. Für gebrauchte Waren kann ein kürzerer Zeitraum gelten, jedoch nicht weniger als ein Jahr.</p><p>Für weitere Informationen zu Ihren Rechten in einem bestimmten Land scannen Sie den nachstehenden QR-Code oder fragen Sie den Verkäufer: <a href=\"https://europa.eu/youreurope/citizens/consumers/shopping/guarantees-returns/index_de.htm\">europa.eu/youreurope/garantien</a></p><p><strong>Was ist zu tun, wenn Sie vertragswidrige Waren erhalten?</strong></p><ol><li>Melden Sie dem Verkäufer das Problem so bald wie möglich.</li><li>Legen Sie einen Kaufnachweis vor, z. B. die Quittung, Rechnung oder einen Kontoauszug.</li></ol><p>Verkäufer und Hersteller können auch gewerbliche Garantien gewähren, die unabhängig von der gesetzlichen Gewährleistung gelten. Diese GARAN-Kennzeichnung zeigt beispielsweise, dass der Hersteller eine <strong>gewerbliche Haltbarkeitsgarantie</strong> ohne zusätzliche Kosten gewährt, die die gesamte Ware abdeckt.</p>",
  },
  consent: {
    title: "Datenschutz-Einstellungen",
    text: "Mit Ihrer Einwilligung messen wir mit Google Analytics, wie diese Website genutzt wird. Sie können ablehnen und die Website trotzdem vollständig nutzen. Ihre Auswahl können Sie jederzeit unter „Cookie-Einstellungen“ in der Fußzeile ändern.",
    textMarketing: "Mit Ihrer Einwilligung messen wir mit Google Analytics, wie diese Website genutzt wird (Statistik), und ob unsere Werbung wirkt (Marketing). Sie können ablehnen und die Website trotzdem vollständig nutzen. Ihre Auswahl können Sie jederzeit unter „Cookie-Einstellungen“ in der Fußzeile ändern.",
    privacyLink: "Mehr dazu in der Datenschutzerklärung",
    acceptAll: "Alle akzeptieren",
    rejectAll: "Ablehnen",
    settings: "Einstellungen",
    settingsTitle: "Cookie-Einstellungen",
    categories: "Kategorien",
    save: "Auswahl speichern",
    saved: "Ihre Auswahl wurde gespeichert.",
    open: "Cookie-Einstellungen",
    essential: {
      title: "Notwendig (immer aktiv)",
      description: "Für den Betrieb der Website nötig, z. B. um Ihre Auswahl hier zu speichern.",
    },
    statistics: {
      title: "Statistik",
      description: "Google Analytics zeigt uns, welche Seiten wie genutzt werden. Dafür setzt Google Cookies.",
    },
    marketing: {
      title: "Marketing",
      description: "Werbe-Tags messen, ob Besuche und Anfragen auf unsere Anzeigen zurückgehen. Dafür setzen die Anbieter Cookies.",
    },
  },
  clickToLoad: {
    notice: "Dieser Inhalt wird von {{provider}} geladen. Erst wenn Sie ihn laden, erhält {{provider}} Ihre IP-Adresse und Gerätedaten.",
    privacyLink: "Datenschutzerklärung",
    button: "Inhalt laden: {{title}}",
  },
};
