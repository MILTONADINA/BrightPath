/**
 * i18n Translation Configuration
 * 
 * Supports: English, French, Swahili, Arabic, Hausa, Yoruba, Amharic
 * Structure: Modular JSON files per language (common, onboarding, payments, errors)
 */

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// English
import enCommon from './languages/en/common.json';
import enOnboarding from './languages/en/onboarding.json';
import enPayments from './languages/en/payments.json';
import enErrors from './languages/en/errors.json';
import enPages from './languages/en/pages.json';

// Swahili
import swCommon from './languages/sw/common.json';
import swOnboarding from './languages/sw/onboarding.json';
import swPayments from './languages/sw/payments.json';
import swErrors from './languages/sw/errors.json';
import swPages from './languages/sw/pages.json';

// French
import frCommon from './languages/fr/common.json';
import frOnboarding from './languages/fr/onboarding.json';
import frPayments from './languages/fr/payments.json';
import frErrors from './languages/fr/errors.json';
import frPages from './languages/fr/pages.json';

// Arabic
import arCommon from './languages/ar/common.json';
import arOnboarding from './languages/ar/onboarding.json';
import arPayments from './languages/ar/payments.json';
import arErrors from './languages/ar/errors.json';

// Hausa
import haCommon from './languages/ha/common.json';
import haOnboarding from './languages/ha/onboarding.json';
import haPayments from './languages/ha/payments.json';
import haErrors from './languages/ha/errors.json';

// Yoruba
import yoCommon from './languages/yo/common.json';
import yoOnboarding from './languages/yo/onboarding.json';
import yoPayments from './languages/yo/payments.json';
import yoErrors from './languages/yo/errors.json';

// Amharic
import amCommon from './languages/am/common.json';
import amOnboarding from './languages/am/onboarding.json';
import amPayments from './languages/am/payments.json';
import amErrors from './languages/am/errors.json';

export const defaultNS = 'common';
export const resources = {
  en: {
    common: enCommon,
    onboarding: enOnboarding,
    payments: enPayments,
    errors: enErrors,
    pages: enPages,
  },
  sw: {
    common: swCommon,
    onboarding: swOnboarding,
    payments: swPayments,
    errors: swErrors,
    pages: swPages,
  },
  fr: {
    common: frCommon,
    onboarding: frOnboarding,
    payments: frPayments,
    errors: frErrors,
    pages: frPages,
  },
  ar: {
    common: arCommon,
    onboarding: arOnboarding,
    payments: arPayments,
    errors: arErrors,
  },
  ha: {
    common: haCommon,
    onboarding: haOnboarding,
    payments: haPayments,
    errors: haErrors,
  },
  yo: {
    common: yoCommon,
    onboarding: yoOnboarding,
    payments: yoPayments,
    errors: yoErrors,
  },
  am: {
    common: amCommon,
    onboarding: amOnboarding,
    payments: amPayments,
    errors: amErrors,
  },
} as const;

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    defaultNS,
    fallbackLng: 'en',
    
    // Supported languages
    supportedLngs: ['en', 'sw', 'fr', 'ar', 'ha', 'yo', 'am'],

    // Language detection
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },

    // Interpolation
    interpolation: {
      escapeValue: false,
    },

    // React specific
    react: {
      useSuspense: true,
    },
  });

// Set document direction for RTL languages
i18n.on('languageChanged', (lng) => {
  document.documentElement.dir = lng === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = lng;
});

export default i18n;

// Helper function to get language name
export function getLanguageName(code: string): string {
  const names: Record<string, string> = {
    en: 'English',
    fr: 'Français',
    sw: 'Kiswahili',
    ar: 'العربية',
    ha: 'Hausa',
    yo: 'Yorùbá',
    am: 'አማርኛ',
  };
  return names[code] || code;
}

// Helper to get all available languages
export function getAvailableLanguages() {
  return [
    { code: 'en', name: 'English', flag: '🇬🇧' },
    { code: 'sw', name: 'Kiswahili', flag: '🇰🇪' },
    { code: 'fr', name: 'Français', flag: '🇫🇷' },
    { code: 'ar', name: 'العربية', flag: '🇸🇦' },
    { code: 'ha', name: 'Hausa', flag: '🇳🇬' },
    { code: 'yo', name: 'Yorùbá', flag: '🇳🇬' },
    { code: 'am', name: 'አማርኛ', flag: '🇪🇹' },
  ];
}

