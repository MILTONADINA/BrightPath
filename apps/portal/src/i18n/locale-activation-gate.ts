/**
 * Feature 40 FR-013 / FR-012 (BP-UX-LOCALE-RENDERING-001): the single portal
 * decision point for which locales may render.
 *
 * FIRST_SCHOOL_PORTAL_V1 ships English only (OWNER-UX-001-Q1). Any other
 * locale is denied unless ALL of these hold:
 *   - the release profile lists it (PORTAL_PROFILE_LOCALES);
 *   - a reviewed, non-machine translation receipt proves it
 *     (REVIEWED_TRANSLATION_RECEIPTS, empty: deny by default);
 *   - the receipt names reviewed fonts that are not Inter-only, and records
 *     verified direction, formats and complete recovery strings.
 * A bundled translation file never activates a locale by existing.
 *
 * Mirrors apps/flutter/lib/i18n/locale_activation_gate.dart and
 * locale_rendering.dart (same defect codes) so web and native decide alike.
 * Presentation only: the gate never grants backend authority.
 */

/** The release profile the portal is built for. */
export const PORTAL_RELEASE_PROFILE = 'FIRST_SCHOOL_PORTAL_V1';

/** English is the source pack and the rendering fallback for every denial. */
export const SOURCE_LOCALE = 'en';

/** Locales each approved release profile may activate. */
export const PORTAL_PROFILE_LOCALES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  FIRST_SCHOOL_PORTAL_V1: Object.freeze(['en']),
});

/** A reviewed translation receipt for one locale (same fields as the native receipt). */
export interface TranslationReceipt {
  locale: string;
  reviewerId: string;
  /** sha256 hex of the reviewed translation artifact. */
  artifactDigest: string;
  machineTranslated: boolean;
  reviewedFonts: readonly string[];
  directionVerified: boolean;
  formatsVerified: boolean;
  recoveryStringsComplete: boolean;
}

/**
 * Reviewed translation receipts by language code. Empty: no locale beyond
 * English has a reviewed receipt, so every other locale is denied.
 * Adding an entry is a reviewed release change, never a runtime input.
 */
export const REVIEWED_TRANSLATION_RECEIPTS: Readonly<Record<string, TranslationReceipt>> = Object.freeze({});

export interface LocaleActivationDecision {
  language: string;
  admitted: boolean;
  /** Every reason the locale is denied; empty when admitted. */
  defects: readonly string[];
}

export interface LocaleGateOptions {
  profile?: string;
  receipts?: Readonly<Record<string, TranslationReceipt>>;
}

/** 'en-GB' -> 'en', 'sw_KE' -> 'sw'. */
export function languageOf(locale: string): string {
  return locale.trim().toLowerCase().split(/[-_]/)[0] ?? '';
}

const DIGEST = /^[a-f0-9]{64}$/;

/** Defects that keep `receipt` from proving `locale`; empty means complete. */
export function receiptDefects(receipt: TranslationReceipt | undefined, locale: string): string[] {
  if (!receipt) return ['receipt_missing'];
  const defects: string[] = [];
  if (receipt.locale !== locale) defects.push('receipt_locale_mismatch');
  if (receipt.reviewerId.trim().length === 0) defects.push('reviewer_missing');
  if (!DIGEST.test(receipt.artifactDigest)) defects.push('artifact_digest_invalid');
  if (receipt.machineTranslated) defects.push('machine_translation');
  const interOnly =
    receipt.reviewedFonts.length === 0 ||
    receipt.reviewedFonts.every((f) => f.trim().toLowerCase().startsWith('inter'));
  if (interOnly && languageOf(locale) !== SOURCE_LOCALE) defects.push('inter_only_fonts');
  if (!receipt.directionVerified) defects.push('direction_unverified');
  if (!receipt.formatsVerified) defects.push('formats_unverified');
  if (!receipt.recoveryStringsComplete) defects.push('recovery_strings_incomplete');
  return defects;
}

/** The full decision for one requested locale. Unknown profiles admit nothing. */
export function decideLocale(requested: string, options: LocaleGateOptions = {}): LocaleActivationDecision {
  const profile = options.profile ?? PORTAL_RELEASE_PROFILE;
  const receipts = options.receipts ?? REVIEWED_TRANSLATION_RECEIPTS;
  const lang = languageOf(requested);
  const defects: string[] = [];
  if (lang.length === 0) defects.push('locale_empty');
  const allowed = PORTAL_PROFILE_LOCALES[profile];
  if (!allowed) defects.push('profile_unknown');
  else if (!allowed.includes(lang)) defects.push('not_in_profile');
  if (lang === SOURCE_LOCALE && defects.length === 0) {
    return { language: lang, admitted: true, defects: [] };
  }
  if (lang !== SOURCE_LOCALE && lang.length > 0) {
    defects.push(...receiptDefects(receipts[lang], lang));
  }
  if (defects.length === 0) return { language: lang, admitted: true, defects: [] };
  return { language: lang, admitted: false, defects: Object.freeze(Array.from(new Set(defects))) };
}

export function isLocaleAdmitted(requested: string, options?: LocaleGateOptions): boolean {
  return decideLocale(requested, options).admitted;
}

/** The locale to render: the request when admitted, otherwise English. */
export function resolveAdmittedLocale(requested: string | null | undefined, options?: LocaleGateOptions): string {
  if (!requested) return SOURCE_LOCALE;
  const decision = decideLocale(requested, options);
  return decision.admitted ? decision.language : SOURCE_LOCALE;
}

/**
 * The admitted subset of `candidates` in their original order, de-duplicated
 * by language. Never empty: English is the rendering fallback.
 */
export function admittedLocales(candidates: Iterable<string>, options?: LocaleGateOptions): string[] {
  const out: string[] = [];
  for (const c of candidates) {
    const d = decideLocale(c, options);
    if (d.admitted && !out.includes(d.language)) out.push(d.language);
  }
  if (out.length === 0) out.push(SOURCE_LOCALE);
  return out;
}

/** Text direction of a locale that passed the gate; a denied locale renders English (ltr). */
export function directionForAdmitted(requested: string, options?: LocaleGateOptions): 'ltr' | 'rtl' {
  const lang = resolveAdmittedLocale(requested, options);
  return ['ar', 'fa', 'he', 'ur'].includes(lang) ? 'rtl' : 'ltr';
}
