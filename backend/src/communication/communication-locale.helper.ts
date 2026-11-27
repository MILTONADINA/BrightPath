/**
 * Localisation rules for communication templates (features/feature-09 FR-005;
 * BP-COMMS-LOCALIZATION-001). A language may only be enabled once every critical
 * and recovery template is present as a reviewed text, and missing text is
 * answered with the approved fallback notice rather than a guessed translation.
 */

/** Closed catalogue of templates that every enabled language must carry. */
export const CRITICAL_RECOVERY_TEMPLATE_KEYS = [
  'otp_verification',
  'password_recovery',
  'account_locked',
  'emergency_notice',
  'safeguarding_alert',
] as const;

export type CriticalRecoveryTemplateKey =
  (typeof CRITICAL_RECOVERY_TEMPLATE_KEYS)[number];

/** Right-to-left base languages that require mixed-direction rendering. */
const RTL_BASE_LANGUAGES: ReadonlySet<string> = new Set([
  'ar',
  'fa',
  'he',
  'ur',
]);

export function directionForLanguage(languageCode: string): 'ltr' | 'rtl' {
  const base = languageCode.split('-')[0].toLowerCase();
  return RTL_BASE_LANGUAGES.has(base) ? 'rtl' : 'ltr';
}

/** The approved honest fallback: no translation is guessed when text is missing. */
export const TEMPLATE_UNAVAILABLE_FALLBACK = {
  code: 'TEMPLATE_NOT_AVAILABLE_IN_LANGUAGE',
  message:
    'This message is not available in this language yet. Please contact the school office.',
} as const;

const LATIN_RUN = /[A-Za-z0-9][A-Za-z0-9 ._@:/+-]*[A-Za-z0-9]|[A-Za-z0-9]/g;

/**
 * Mixed-direction rendering: in a right-to-left paragraph each Latin or digit run
 * is wrapped in an isolate (LRI ... PDI) so its own order survives the bidi
 * algorithm (for example an email address inside an Arabic sentence).
 */
export function isolateMixedDirection(
  text: string,
  direction: 'ltr' | 'rtl',
): string {
  if (direction !== 'rtl') return text;
  return text.replace(LATIN_RUN, (run) => `\u2066${run}\u2069`);
}
