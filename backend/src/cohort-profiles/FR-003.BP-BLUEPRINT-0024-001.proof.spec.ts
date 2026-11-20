import { decideLocaleAdmission } from './profile-locale-admission.helper';
import type {
  CohortProfilesLocaleAdmissionDto,
  CohortProfilesLocaleChecksDto,
} from './dto/cohort-profiles-evidence.dto';

const pass = (native = false): CohortProfilesLocaleChecksDto => ({
  rtl: 'PASS',
  script_glyph: 'PASS',
  long_name: 'PASS',
  text_scale: 'PASS',
  keyboard: 'PASS',
  switch_access: 'PASS',
  screen_reader: 'PASS',
  ...(native ? { target_48dp: 'PASS' as const } : {}),
});
const dto = (
  over: Partial<CohortProfilesLocaleAdmissionDto> = {},
): CohortProfilesLocaleAdmissionDto => ({
  intent_id: 'l1',
  surface: 'web',
  script: 'Arab',
  direction: 'rtl',
  translation_key_version: 'v1',
  untranslated_critical_keys: [],
  journeys: [
    { journey: 'login', checks: pass(), evidence_ref: 'ev-l' },
    { journey: 'recovery', checks: pass(), evidence_ref: 'ev-r' },
  ],
  review_kind: 'professional',
  review_ref: 'rv-1',
  a11y_ref: 'a11y-1',
  wcag_level: 'WCAG_2_2_AA',
  ...over,
});

describe('feature 08 locale admission proof', () => {
  it('FR-003 BP-BLUEPRINT-0024-001: a locale is admitted only when login and recovery pass every check with review and WCAG 2.2 AA', () => {
    expect(decideLocaleAdmission(dto())).toEqual({ admitted: true });
  });

  it('FR-003 BP-BLUEPRINT-0024-001: untranslated critical text fails admission even when every accessibility check passes', () => {
    expect(
      decideLocaleAdmission(
        dto({ untranslated_critical_keys: ['auth.login'] }),
      ),
    ).toEqual({
      admitted: false,
      reason: 'UNTRANSLATED',
      keys: ['auth.login'],
    });
  });

  it.each([
    'rtl',
    'script_glyph',
    'long_name',
    'text_scale',
    'keyboard',
    'switch_access',
    'screen_reader',
  ] as const)(
    'FR-003 BP-BLUEPRINT-0024-001: a failing %s check on recovery denies admission',
    (check) => {
      const verdict = decideLocaleAdmission(
        dto({
          journeys: [
            { journey: 'login', checks: pass(), evidence_ref: 'ev-l' },
            {
              journey: 'recovery',
              checks: { ...pass(), [check]: 'FAIL' },
              evidence_ref: 'ev-r',
            },
          ],
        }),
      );
      expect(verdict).toMatchObject({ admitted: false, reason: 'A11Y' });
      expect(JSON.stringify(verdict)).toContain(`recovery.${check}`);
    },
  );

  it('FR-003 BP-BLUEPRINT-0024-001: native admission needs the 48dp target check and web needs no 48dp check', () => {
    const native = dto({ surface: 'native', wcag_level: undefined });
    expect(decideLocaleAdmission(native)).toMatchObject({
      admitted: false,
      missing: ['login.target_48dp', 'recovery.target_48dp'],
    });
    expect(
      decideLocaleAdmission({
        ...native,
        journeys: native.journeys.map((j) => ({ ...j, checks: pass(true) })),
      }),
    ).toEqual({ admitted: true });
  });

  it('FR-003 BP-BLUEPRINT-0024-001: a locale without professional or context-competent review is not admitted', () => {
    expect(
      decideLocaleAdmission(
        dto({ review_kind: undefined, review_ref: undefined }),
      ),
    ).toMatchObject({ admitted: false, reason: 'A11Y' });
  });
});
