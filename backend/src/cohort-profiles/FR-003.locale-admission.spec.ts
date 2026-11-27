import { ErrorCode } from '../common/errors/error-codes';
import { decideLocaleAdmission } from './profile-locale-admission.helper';
import { ProfileLocaleAdmissionService } from './profile-locale-admission.service';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';
import type {
  CohortProfilesLocaleAdmissionDto,
  CohortProfilesLocaleChecksDto,
} from './dto/cohort-profiles-evidence.dto';

/** Feature 08 FR-003 (BP-BLUEPRINT-0024-001, BP-BLUEPRINT-0024-AC-001). */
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
  intent_id: 'locale-en-1',
  surface: 'web',
  script: 'Latn',
  direction: 'ltr',
  translation_key_version: 'v1',
  untranslated_critical_keys: [],
  journeys: [
    { journey: 'login', checks: pass(), evidence_ref: 'ev-login' },
    { journey: 'recovery', checks: pass(), evidence_ref: 'ev-recovery' },
  ],
  review_kind: 'professional',
  review_ref: 'review-1',
  a11y_ref: 'a11y-1',
  wcag_level: 'WCAG_2_2_AA',
  ...over,
});

describe('FR-003 locale admission', () => {
  it('admits a locale whose login and recovery journeys pass every check with review', () => {
    expect(decideLocaleAdmission(dto())).toEqual({ admitted: true });
  });

  it('fails on untranslated critical text, naming the key ids', () => {
    expect(
      decideLocaleAdmission(
        dto({
          untranslated_critical_keys: [
            'auth.recovery.sent',
            'auth.login.error',
          ],
        }),
      ),
    ).toEqual({
      admitted: false,
      reason: 'UNTRANSLATED',
      keys: ['auth.login.error', 'auth.recovery.sent'],
    });
  });

  it('requires login and recovery coverage, every check PASS, review and WCAG 2.2 AA on web', () => {
    const verdict = decideLocaleAdmission(
      dto({
        journeys: [
          { journey: 'login', checks: { ...pass(), screen_reader: 'FAIL' } },
        ],
        review_kind: undefined,
        wcag_level: undefined,
      }),
    );
    expect(verdict).toEqual({
      admitted: false,
      reason: 'A11Y',
      missing: [
        'journey:recovery',
        'login.screen_reader',
        'login.evidence_ref',
        'review',
        'wcag_level',
      ],
    });
  });

  it('requires the 48dp target check on native', () => {
    const native = dto({ surface: 'native', wcag_level: undefined });
    expect(decideLocaleAdmission(native)).toMatchObject({
      admitted: false,
      missing: ['login.target_48dp', 'recovery.target_48dp'],
    });
    native.journeys = native.journeys.map((j) => ({
      ...j,
      checks: pass(true),
    }));
    expect(decideLocaleAdmission(native)).toEqual({ admitted: true });
  });

  it('answers 422 UNTRANSLATED_CRITICAL_TEXT, audits the refusal, stores nothing', async () => {
    const prisma = cohortProfilesPrismaDouble();
    const service = new ProfileLocaleAdmissionService(prisma as never);
    await expect(
      service.admitLocale(
        'a',
        'en',
        dto({ untranslated_critical_keys: ['auth.login.error'] }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROFILE_LOCALE_UNTRANSLATED_CRITICAL_TEXT,
    });
    await expect(
      service.admitLocale(
        'a',
        'en',
        dto({ a11y_ref: undefined, intent_id: 'x2' }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROFILE_LOCALE_A11Y_EVIDENCE_MISSING,
    });
    expect(prisma.locale_admissions.create).not.toHaveBeenCalled();
    expect(prisma.control_plane_audit_facts.create).toHaveBeenCalledTimes(2);
  });

  it('records an admission with its audit fact atomically', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.locale_admissions.create.mockResolvedValue({ id: 'l1' });
    await new ProfileLocaleAdmissionService(prisma as never).admitLocale(
      'a',
      'en',
      dto(),
    );
    expect(prisma.locale_admissions.create.mock.calls[0][0].data).toMatchObject(
      {
        locale: 'en',
        outcome: 'ADMITTED',
      },
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
