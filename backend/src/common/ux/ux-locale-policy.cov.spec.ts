import * as locale from './ux-locale-policy.helper';

const goodReceipt = (
  over: Partial<locale.UxTranslationReceipt> = {},
): locale.UxTranslationReceipt => ({
  locale: 'sw',
  reviewer_id: 'rev-1',
  reviewed_at: '2026-11-01',
  artifact_digest: 'a'.repeat(64),
  translation_method: 'HUMAN',
  reviewed_fonts: ['Noto Sans'],
  direction_verified: true,
  formats_verified: true,
  error_and_recovery_strings_complete: true,
  ...over,
});

describe('ux locale policy coverage gaps', () => {
  it('requires a receipt at all', () => {
    expect(locale.receiptDefects(null, 'sw')).toEqual(['receipt_missing']);
    expect(locale.receiptDefects(undefined, 'sw')).toEqual(['receipt_missing']);
  });

  it('accepts a complete human receipt', () => {
    expect(locale.receiptDefects(goodReceipt(), 'sw')).toEqual([]);
  });

  it('lists every defect of an incomplete receipt', () => {
    const r = goodReceipt({
      locale: 'fr',
      reviewer_id: '',
      artifact_digest: 'short',
      translation_method: 'MACHINE',
      reviewed_fonts: ['Inter'],
      direction_verified: false,
      formats_verified: false,
      error_and_recovery_strings_complete: false,
    });
    expect(locale.receiptDefects(r, 'sw')).toEqual([
      'receipt_locale_mismatch',
      'reviewer_missing',
      'artifact_digest_invalid',
      'machine_translation',
      'inter_only_fonts',
      'direction_unverified',
      'formats_unverified',
      'recovery_strings_incomplete',
    ]);
  });

  it('activates a non-English locale only with a defect-free receipt in a profile that lists it', () => {
    jest.replaceProperty(locale, 'UX_PROFILE_LOCALES', { P: ['en', 'sw'] });
    expect(
      locale.localeActivation('P', 'sw-KE', goodReceipt({ locale: 'sw-KE' })),
    ).toEqual({ active: true });
    expect(locale.localeActivation('P', 'sw-KE', null)).toEqual({
      active: false,
      reason: 'receipt_missing',
    });
  });
});
