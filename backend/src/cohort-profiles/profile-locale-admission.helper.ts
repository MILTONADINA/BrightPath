import type {
  CohortProfilesLocaleAdmissionDto,
  CohortProfilesLocaleChecksDto,
} from './dto/cohort-profiles-evidence.dto';

/**
 * Locale admission (feature 08 FR-003, BP-BLUEPRINT-0024-001). Pure decision.
 * Untranslated critical text is refused first, naming the key ids. Otherwise
 * login and recovery must both be covered, every journey must PASS each check
 * (RTL, script glyph, long name, text scale, keyboard, switch, screen reader,
 * and 48dp targets on native), with a review by a professional or
 * context-competent reviewer, an accessibility evidence reference and, on web,
 * WCAG 2.2 AA.
 */
export const REQUIRED_LOCALE_JOURNEYS = ['login', 'recovery'] as const;

const COMMON_CHECKS: (keyof CohortProfilesLocaleChecksDto)[] = [
  'rtl',
  'script_glyph',
  'long_name',
  'text_scale',
  'keyboard',
  'switch_access',
  'screen_reader',
];

export type LocaleAdmissionVerdict =
  | { admitted: true }
  | { admitted: false; reason: 'UNTRANSLATED'; keys: string[] }
  | { admitted: false; reason: 'A11Y'; missing: string[] };

export function decideLocaleAdmission(
  dto: CohortProfilesLocaleAdmissionDto,
): LocaleAdmissionVerdict {
  if (dto.untranslated_critical_keys.length > 0) {
    return {
      admitted: false,
      reason: 'UNTRANSLATED',
      keys: [...new Set(dto.untranslated_critical_keys)].sort(),
    };
  }
  const missing: string[] = [];
  const checks =
    dto.surface === 'native'
      ? [...COMMON_CHECKS, 'target_48dp' as const]
      : COMMON_CHECKS;
  for (const required of REQUIRED_LOCALE_JOURNEYS) {
    if (!dto.journeys.some((j) => j.journey === required))
      missing.push(`journey:${required}`);
  }
  for (const journey of dto.journeys) {
    for (const check of checks) {
      if (journey.checks[check] !== 'PASS')
        missing.push(`${journey.journey}.${check}`);
    }
    if (!journey.evidence_ref) missing.push(`${journey.journey}.evidence_ref`);
  }
  if (!dto.review_kind || !dto.review_ref) missing.push('review');
  if (!dto.a11y_ref) missing.push('a11y_ref');
  if (dto.surface === 'web' && dto.wcag_level !== 'WCAG_2_2_AA')
    missing.push('wcag_level');
  return missing.length === 0
    ? { admitted: true }
    : { admitted: false, reason: 'A11Y', missing };
}
