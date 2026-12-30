/**
 * Feature 40 FR-012 / FR-013 (BP-UX-LOCALE-RENDERING-001).
 *
 * FIRST_SCHOOL_PORTAL_V1 ships English only (OWNER-UX-001-Q1, O-40-3). Every
 * further locale needs a reviewed translation receipt covering fonts,
 * direction, number/date/currency formats and complete error and recovery
 * strings; machine translation or Inter-only rendering is not proof
 * (BP-GLOBAL-AC-009). Even with a complete receipt, a locale is NOT active in
 * a profile that does not list it.
 */

export const UX_PROFILE_LOCALES: Readonly<Record<string, readonly string[]>> =
  Object.freeze({
    FIRST_SCHOOL_PORTAL_V1: Object.freeze(['en']),
  });

export const UX_RTL_LANGUAGES: readonly string[] = ['ar', 'fa', 'he', 'ur'];

export interface UxTranslationReceipt {
  locale: string;
  /** Human reviewer identity (opaque id); never empty. */
  reviewer_id: string;
  reviewed_at: string;
  /** Content digest of the reviewed string pack. */
  artifact_digest: string;
  translation_method: 'HUMAN' | 'HUMAN_POST_EDITED_MT' | 'MACHINE';
  /** Bundled, licensed font families that cover the locale's script. */
  reviewed_fonts: readonly string[];
  direction_verified: boolean;
  formats_verified: boolean;
  error_and_recovery_strings_complete: boolean;
}

export type UxLocaleVerdict =
  { active: true } | { active: false; reason: string };

const DIGEST = /^[a-f0-9]{64}$/;
const INTER_ONLY = (fonts: readonly string[]) =>
  fonts.length === 0 || fonts.every((f) => /^inter\b/i.test(f.trim()));

export function receiptDefects(
  r: UxTranslationReceipt | null | undefined,
  locale: string,
): string[] {
  if (!r) return ['receipt_missing'];
  const d: string[] = [];
  if (r.locale !== locale) d.push('receipt_locale_mismatch');
  if (!r.reviewer_id) d.push('reviewer_missing');
  if (!DIGEST.test(r.artifact_digest ?? '')) d.push('artifact_digest_invalid');
  if (r.translation_method === 'MACHINE') d.push('machine_translation');
  if (INTER_ONLY(r.reviewed_fonts ?? []) && languageOf(locale) !== 'en')
    d.push('inter_only_fonts');
  if (!r.direction_verified) d.push('direction_unverified');
  if (!r.formats_verified) d.push('formats_unverified');
  if (!r.error_and_recovery_strings_complete)
    d.push('recovery_strings_incomplete');
  return d;
}

export function languageOf(locale: string): string {
  return locale.toLowerCase().split(/[-_]/)[0];
}

/** May `locale` be active under `profile`? English needs no receipt. */
export function localeActivation(
  profile: string,
  locale: string,
  receipt?: UxTranslationReceipt | null,
): UxLocaleVerdict {
  const allowed = UX_PROFILE_LOCALES[profile];
  if (!allowed) return { active: false, reason: 'unknown_profile' };
  const lang = languageOf(locale);
  if (!allowed.includes(lang))
    return { active: false, reason: 'not_in_profile' };
  if (lang === 'en') return { active: true };
  const defects = receiptDefects(receipt, locale);
  return defects.length === 0
    ? { active: true }
    : { active: false, reason: defects[0] };
}

export function directionOf(locale: string): 'rtl' | 'ltr' {
  return UX_RTL_LANGUAGES.includes(languageOf(locale)) ? 'rtl' : 'ltr';
}

/**
 * Isolate a Latin identifier (invoice number, admission number) inside
 * mixed-direction text with FIRST STRONG ISOLATE ... POP DIRECTIONAL ISOLATE,
 * so it renders in its own direction and stays copyable.
 */
export function isolateIdentifier(id: string): string {
  return `\u2068${id}\u2069`;
}
