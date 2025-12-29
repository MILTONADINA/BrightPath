/**
 * i18n Translation Configuration
 * 
 * Supports: English, French, Swahili, Arabic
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

// Swahili
import swCommon from './languages/sw/common.json';
import swOnboarding from './languages/sw/onboarding.json';
import swPayments from './languages/sw/payments.json';
import swErrors from './languages/sw/errors.json';

// French
import frCommon from './languages/fr/common.json';
import frOnboarding from './languages/fr/onboarding.json';
import frPayments from './languages/fr/payments.json';
import frErrors from './languages/fr/errors.json';

// Arabic
import arCommon from './languages/ar/common.json';
import arOnboarding from './languages/ar/onboarding.json';
import arPayments from './languages/ar/payments.json';
import arErrors from './languages/ar/errors.json';

export const defaultNS = 'common';
export const resources = {
  en: {
    common: enCommon,
    onboarding: enOnboarding,
    payments: enPayments,
    errors: enErrors,
  },
  sw: {
    common: swCommon,
    onboarding: swOnboarding,
    payments: swPayments,
    errors: swErrors,
  },
  fr: {
    common: frCommon,
    onboarding: frOnboarding,
    payments: frPayments,
    errors: frErrors,
  },
  ar: {
    common: arCommon,
    onboarding: arOnboarding,
    payments: arPayments,
    errors: arErrors,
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
    supportedLngs: ['en', 'sw', 'fr', 'ar'],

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
  ];
}
