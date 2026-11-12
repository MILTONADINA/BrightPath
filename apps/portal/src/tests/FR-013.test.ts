/**
 * Feature 40 FR-013 (BP-UX-LOCALE-RENDERING-001): FIRST_SCHOOL_PORTAL_V1 ships
 * English only; every further locale needs a reviewed translation receipt
 * before activation. Mirrors apps/flutter/lib/i18n/locale_activation_gate.dart.
 */
import { afterAll, describe, expect, it } from 'vitest';
import i18n, { activateLanguage, BUNDLED_LANGUAGES, getAvailableLanguages } from '@/i18n/config';
import {
  admittedLocales,
  decideLocale,
  directionForAdmitted,
  PORTAL_PROFILE_LOCALES,
  PORTAL_RELEASE_PROFILE,
  receiptDefects,
  resolveAdmittedLocale,
  REVIEWED_TRANSLATION_RECEIPTS,
  type TranslationReceipt,
} from '@/i18n/locale-activation-gate';

const DIGEST = 'a'.repeat(64);

function receipt(over: Partial<TranslationReceipt> = {}): TranslationReceipt {
  return {
    locale: 'sw',
    reviewerId: 'reviewer-1',
    artifactDigest: DIGEST,
    machineTranslated: false,
    reviewedFonts: ['Noto Sans'],
    directionVerified: true,
    formatsVerified: true,
    recoveryStringsComplete: true,
    ...over,
  };
}

describe('FR-013 locale activation gate (portal)', () => {
  afterAll(async () => {
    await activateLanguage('en');
  });

  it('the first profile lists English only and the receipt registry is empty (deny by default)', () => {
    expect(PORTAL_RELEASE_PROFILE).toBe('FIRST_SCHOOL_PORTAL_V1');
    expect(PORTAL_PROFILE_LOCALES.FIRST_SCHOOL_PORTAL_V1).toEqual(['en']);
    expect(Object.keys(REVIEWED_TRANSLATION_RECEIPTS)).toHaveLength(0);
  });

  it('admits English and English regional tags', () => {
    expect(decideLocale('en')).toEqual({ language: 'en', admitted: true, defects: [] });
    expect(decideLocale('en-GB').admitted).toBe(true);
  });

  it.each(['sw', 'fr', 'ar', 'ha', 'yo', 'am'])('denies bundled locale %s without a profile entry and receipt', (lng) => {
    const d = decideLocale(lng);
    expect(d.admitted).toBe(false);
    expect(d.defects).toContain('not_in_profile');
    expect(d.defects).toContain('receipt_missing');
  });

  it('a complete receipt alone does not activate a locale the profile does not list', () => {
    const d = decideLocale('sw', { receipts: { sw: receipt() } });
    expect(d.admitted).toBe(false);
    expect(d.defects).toEqual(['not_in_profile']);
  });

  it('an unknown profile admits nothing, not even English', () => {
    const d = decideLocale('en', { profile: 'UNAPPROVED_PROFILE' });
    expect(d.admitted).toBe(false);
    expect(d.defects).toContain('profile_unknown');
  });

  it('reports every receipt defect at once', () => {
    const defects = receiptDefects(
      receipt({
        locale: 'fr',
        reviewerId: ' ',
        artifactDigest: 'not-a-digest',
        machineTranslated: true,
        reviewedFonts: ['Inter'],
        directionVerified: false,
        formatsVerified: false,
        recoveryStringsComplete: false,
      }),
      'sw',
    );
    expect(defects).toEqual([
      'receipt_locale_mismatch',
      'reviewer_missing',
      'artifact_digest_invalid',
      'machine_translation',
      'inter_only_fonts',
      'direction_unverified',
      'formats_unverified',
      'recovery_strings_incomplete',
    ]);
    expect(receiptDefects(undefined, 'sw')).toEqual(['receipt_missing']);
    expect(receiptDefects(receipt(), 'sw')).toEqual([]);
  });

  it('resolves unadmitted requests to English, never a closest unreviewed locale', () => {
    expect(resolveAdmittedLocale('ar')).toBe('en');
    expect(resolveAdmittedLocale(null)).toBe('en');
    expect(directionForAdmitted('ar')).toBe('ltr');
    expect(admittedLocales(['ar', 'sw'])).toEqual(['en']);
    expect(admittedLocales(BUNDLED_LANGUAGES)).toEqual(['en']);
  });

  it('i18next supports only admitted locales and selectors offer only English', () => {
    const supported = (i18n.options.supportedLngs || []).filter((l) => l !== 'cimode');
    expect(supported).toEqual(['en']);
    expect(getAvailableLanguages().map((l) => l.code)).toEqual(['en']);
  });

  it.each(['sw', 'ar', 'am'])('activateLanguage(%s) refuses and falls back to English', async (lng) => {
    const decision = await activateLanguage(lng);
    expect(decision.admitted).toBe(false);
    expect(i18n.language).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('activateLanguage(en) is admitted', async () => {
    const decision = await activateLanguage('en');
    expect(decision.admitted).toBe(true);
    expect(i18n.language).toBe('en');
  });
});
