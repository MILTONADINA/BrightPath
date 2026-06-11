/**
 * i18n Translation Configuration
 *
 * Supports: English, French, Swahili, Arabic, Hausa, Yoruba, Amharic
 * Structure: Modular JSON files per language (common, onboarding, payments, errors, pages)
 *
 * Bundle strategy:
 *   - English is eagerly loaded as part of the initial bundle (default language).
 *   - All other languages are lazy-loaded via dynamic import() the first time they
 *     are selected. This prevents all seven language bundles from being included in
 *     the initial JS chunk.
 *
 * Missing translations:
 *   - All 7 languages now have all 5 namespace files (common, onboarding, payments, errors, pages).
 *     The loader handles missing files gracefully (namespace is simply skipped).
 */

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// ── Eagerly-loaded English resources ─────────────────────────────────────────
import enCommon from './languages/en/common.json';
import enOnboarding from './languages/en/onboarding.json';
import enPayments from './languages/en/payments.json';
import enErrors from './languages/en/errors.json';
import enPages from './languages/en/pages.json';

// ── Namespace list ────────────────────────────────────────────────────────────
// 'pages' is absent for ar / ha / yo / am — the loader skips missing files.
const NAMESPACES = ['common', 'onboarding', 'payments', 'errors', 'pages'] as const;
type Namespace = (typeof NAMESPACES)[number];

export const defaultNS: Namespace = 'common';

// ── Lazy-load helper ──────────────────────────────────────────────────────────
// Vite resolves dynamic imports with string literals that contain a fixed prefix
// and a variable suffix. We use a switch to emit a static import expression per
// language so Vite can build separate async chunks for each one.

async function loadNamespace(lng: string, ns: Namespace): Promise<Record<string, unknown> | null> {
  try {
    switch (lng) {
      case 'sw':
        switch (ns) {
          case 'common':      return (await import('./languages/sw/common.json')).default;
          case 'onboarding':  return (await import('./languages/sw/onboarding.json')).default;
          case 'payments':    return (await import('./languages/sw/payments.json')).default;
          case 'errors':      return (await import('./languages/sw/errors.json')).default;
          case 'pages':       return (await import('./languages/sw/pages.json')).default;
        }
        break;
      case 'fr':
        switch (ns) {
          case 'common':      return (await import('./languages/fr/common.json')).default;
          case 'onboarding':  return (await import('./languages/fr/onboarding.json')).default;
          case 'payments':    return (await import('./languages/fr/payments.json')).default;
          case 'errors':      return (await import('./languages/fr/errors.json')).default;
          case 'pages':       return (await import('./languages/fr/pages.json')).default;
        }
        break;
      case 'ar':
        switch (ns) {
          case 'common':      return (await import('./languages/ar/common.json')).default;
          case 'onboarding':  return (await import('./languages/ar/onboarding.json')).default;
          case 'payments':    return (await import('./languages/ar/payments.json')).default;
          case 'errors':      return (await import('./languages/ar/errors.json')).default;
          case 'pages':       return (await import('./languages/ar/pages.json')).default;
        }
        break;
      case 'ha':
        switch (ns) {
          case 'common':      return (await import('./languages/ha/common.json')).default;
          case 'onboarding':  return (await import('./languages/ha/onboarding.json')).default;
          case 'payments':    return (await import('./languages/ha/payments.json')).default;
          case 'errors':      return (await import('./languages/ha/errors.json')).default;
          case 'pages':       return (await import('./languages/ha/pages.json')).default;
        }
        break;
      case 'yo':
        switch (ns) {
          case 'common':      return (await import('./languages/yo/common.json')).default;
          case 'onboarding':  return (await import('./languages/yo/onboarding.json')).default;
          case 'payments':    return (await import('./languages/yo/payments.json')).default;
          case 'errors':      return (await import('./languages/yo/errors.json')).default;
          case 'pages':       return (await import('./languages/yo/pages.json')).default;
        }
        break;
      case 'am':
        switch (ns) {
          case 'common':      return (await import('./languages/am/common.json')).default;
          case 'onboarding':  return (await import('./languages/am/onboarding.json')).default;
          case 'payments':    return (await import('./languages/am/payments.json')).default;
          case 'errors':      return (await import('./languages/am/errors.json')).default;
          case 'pages':       return (await import('./languages/am/pages.json')).default;
        }
        break;
      default:
        return null;
    }
  } catch {
    // File genuinely missing — let i18next fall back to English for those keys
    return null;
  }
  return null;
}

// ── i18n initialisation ───────────────────────────────────────────────────────
i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    // Only English is pre-loaded; everything else arrives via languageChanged.
    resources: {
      en: {
        common: enCommon,
        onboarding: enOnboarding,
        payments: enPayments,
        errors: enErrors,
        pages: enPages,
      },
    },
    defaultNS,
    // Bare keys used inside a component that declared a non-default namespace
    // (e.g. useTranslation('onboarding') calling t('back')) fall back to the
    // shared 'common' catalog instead of rendering the literal key. (audit F-025)
    fallbackNS: 'common',
    fallbackLng: 'en',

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

// ── Lazy-load non-English bundles on demand ───────────────────────────────────
i18n.on('languageChanged', async (lng: string) => {
  // Always update document direction and language attribute.
  document.documentElement.dir = lng === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = lng;

  // English is already in the initial bundle — nothing more to do.
  if (lng === 'en') return;

  // Load each namespace the first time this language is activated.
  await Promise.all(
    NAMESPACES.map(async (ns) => {
      if (i18n.hasResourceBundle(lng, ns)) return; // already loaded

      const translations = await loadNamespace(lng, ns);
      if (translations) {
        i18n.addResourceBundle(lng, ns, translations, /* deep */ true, /* overwrite */ false);
      }
    }),
  );
});

export default i18n;

// ── Helpers ───────────────────────────────────────────────────────────────────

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

export function getAvailableLanguages() {
  return [
    { code: 'en', name: 'English',    flag: '🇬🇧' },
    { code: 'sw', name: 'Kiswahili',  flag: '🇰🇪' },
    { code: 'fr', name: 'Français',   flag: '🇫🇷' },
    { code: 'ar', name: 'العربية',    flag: '🇸🇦' },
    { code: 'ha', name: 'Hausa',      flag: '🇳🇬' },
    { code: 'yo', name: 'Yorùbá',     flag: '🇳🇬' },
    { code: 'am', name: 'አማርኛ',      flag: '🇪🇹' },
  ];
}
