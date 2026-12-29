import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../common/errors/error-codes';
import type { CohortProfileCapability } from '../common/capabilities/cohort-profiles.capabilities';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import {
  draftedByAnother,
  steppedUp,
} from './testing/operator-write.spec-helper';
import { ProfileBudgetsService } from './profile-budgets.service';
import { ProfileEvidenceController } from './profile-evidence.controller';
import { ProfileLocaleAdmissionService } from './profile-locale-admission.service';
import {
  CohortProfilesLocaleAdmissionDto,
  CohortProfilesLocaleParamDto,
  type CohortProfilesLocaleChecksDto,
} from './dto/cohort-profiles-evidence.dto';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/**
 * US-08.3 Admit a locale only when its critical journeys are complete and
 * accessible (feature 08; BP-BLUEPRINT-0024-001, BP-BLUEPRINT-0024-AC-001).
 *
 * Independent test: admit the single enabled locale by running login and
 * recovery with long names, text scaling, keyboard and screen reader; a
 * missing translation key in a critical string fails admission. Driven end to
 * end through ProfileEvidenceController -> CohortProfilesAccessService ->
 * ProfileLocaleAdmissionService over the Prisma double.
 */
const PLATFORM = '33333333-3333-4333-8333-333333333333';
const req = { user: { sub: PLATFORM } };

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

/** The single enabled locale of the draft profile: English, web portal. */
const english = (
  over: Partial<CohortProfilesLocaleAdmissionDto> = {},
): CohortProfilesLocaleAdmissionDto => ({
  intent_id: 'locale-en-web-1',
  surface: 'web',
  script: 'Latn',
  direction: 'ltr',
  translation_key_version: 'tk-2026-11-01',
  untranslated_critical_keys: [],
  journeys: [
    { journey: 'login', checks: pass(), evidence_ref: 'a11y/login-run-3' },
    {
      journey: 'recovery',
      checks: pass(),
      evidence_ref: 'a11y/recovery-run-3',
    },
  ],
  review_kind: 'professional',
  review_ref: 'review/en-2026-11',
  a11y_ref: 'a11y/wcag22-en',
  wcag_level: 'WCAG_2_2_AA',
  ...over,
});

function harness(
  granted: [string, CohortProfileCapability][] = [
    [PLATFORM, 'profile.locale.admit'],
  ],
) {
  const prisma = cohortProfilesPrismaDouble();
  prisma.locale_admissions.create.mockImplementation(
    (args: { data: Record<string, unknown> }) =>
      Promise.resolve({
        id: '66666666-6666-4666-8666-666666666666',
        locale: args.data.locale,
        surface: args.data.surface,
        outcome: args.data.outcome,
        translation_key_version: args.data.translation_key_version,
        request_digest: args.data.request_digest,
        created_at: new Date('2026-11-12T00:00:00Z'),
      }),
  );
  const access = new CohortProfilesAccessService(
    {
      platformGranted: (a: string, c: CohortProfileCapability) =>
        Promise.resolve(granted.some(([x, y]) => x === a && y === c)),
      tenantGranted: () => Promise.resolve(false),
    },
    steppedUp,
    draftedByAnother,
  );
  const controller = new ProfileEvidenceController(
    access,
    new ProfileBudgetsService(prisma as never),
    new ProfileLocaleAdmissionService(prisma as never),
  );
  return { prisma, controller };
}

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error as {
      code: string;
      details?: { keys?: string[]; missing?: string[] };
    };
  }
  throw new Error('expected a refusal');
}

describe('US-08.3 locale and accessibility admission across login and recovery', () => {
  it('admits the single enabled locale when login and recovery pass every check with review', async () => {
    const { controller, prisma } = harness();
    const row = await controller.admitLocale(req, { locale: 'en' }, english());
    expect(row).toMatchObject({ locale: 'en', outcome: 'ADMITTED' });
    const data = prisma.locale_admissions.create.mock.calls[0][0].data;
    expect(data.journey_coverage).toEqual([
      { journey: 'login', evidence_ref: 'a11y/login-run-3' },
      { journey: 'recovery', evidence_ref: 'a11y/recovery-run-3' },
    ]);
    expect(
      prisma.control_plane_audit_facts.create.mock.calls[0][0].data,
    ).toMatchObject({
      action: 'profile.locale.admitted',
      outcome_code: 'ADMITTED',
    });
    // Admission is evidence only: it enables no language and writes no profile cell.
    expect(prisma.profile_cells.create).not.toHaveBeenCalled();
  });

  it('fails on a missing translation key in a critical string, naming the key, with no admission row', async () => {
    const { controller, prisma } = harness();
    const err = await refusal(
      controller.admitLocale(
        req,
        { locale: 'en' },
        english({
          untranslated_critical_keys: [
            'auth.recovery.link_sent',
            'auth.login.error.invalid',
            'auth.recovery.link_sent',
          ],
        }),
      ),
    );
    expect(err.code).toBe(ErrorCode.PROFILE_LOCALE_UNTRANSLATED_CRITICAL_TEXT);
    expect(err.details?.keys).toEqual([
      'auth.login.error.invalid',
      'auth.recovery.link_sent',
    ]);
    expect(prisma.locale_admissions.create).not.toHaveBeenCalled();
    const audit = prisma.control_plane_audit_facts.create.mock.calls[0][0];
    expect(audit.data.outcome_code).toBe(
      ErrorCode.PROFILE_LOCALE_UNTRANSLATED_CRITICAL_TEXT,
    );
    expect(JSON.stringify(audit)).not.toContain('auth.login');
  });

  it.each([
    ['long localized names', 'long_name'],
    ['text scaling', 'text_scale'],
    ['keyboard', 'keyboard'],
    ['switch access', 'switch_access'],
    ['screen reader', 'screen_reader'],
    ['RTL', 'rtl'],
    ['script glyphs', 'script_glyph'],
  ] as const)('fails when %s fails on recovery', async (_label, check) => {
    const { controller } = harness();
    const err = await refusal(
      controller.admitLocale(
        req,
        { locale: 'en' },
        english({
          journeys: [
            { journey: 'login', checks: pass(), evidence_ref: 'l' },
            {
              journey: 'recovery',
              checks: { ...pass(), [check]: 'FAIL' },
              evidence_ref: 'r',
            },
          ],
        }),
      ),
    );
    expect(err.code).toBe(ErrorCode.PROFILE_LOCALE_A11Y_EVIDENCE_MISSING);
    expect(err.details?.missing).toEqual([`recovery.${check}`]);
  });

  it('requires both critical journeys, human review, accessibility evidence and WCAG 2.2 AA on web', async () => {
    const { controller } = harness();
    const err = await refusal(
      controller.admitLocale(
        req,
        { locale: 'en' },
        english({
          journeys: [{ journey: 'login', checks: pass(), evidence_ref: 'l' }],
          review_kind: undefined,
          a11y_ref: undefined,
          wcag_level: undefined,
        }),
      ),
    );
    expect(err.details?.missing).toEqual([
      'journey:recovery',
      'review',
      'a11y_ref',
      'wcag_level',
    ]);
  });

  it('requires 48dp targets on native', async () => {
    const { controller } = harness();
    const err = await refusal(
      controller.admitLocale(
        req,
        { locale: 'en' },
        english({ surface: 'native', wcag_level: undefined }),
      ),
    );
    expect(err.details?.missing).toEqual([
      'login.target_48dp',
      'recovery.target_48dp',
    ]);
    await expect(
      controller.admitLocale(
        req,
        { locale: 'en' },
        english({
          intent_id: 'locale-en-native-1',
          surface: 'native',
          wcag_level: undefined,
          journeys: [
            { journey: 'login', checks: pass(true), evidence_ref: 'l' },
            { journey: 'recovery', checks: pass(true), evidence_ref: 'r' },
          ],
        }),
      ),
    ).resolves.toMatchObject({ outcome: 'ADMITTED' });
  });

  it('refuses without the platform capability before any read', async () => {
    const { controller, prisma } = harness([]);
    await expect(
      controller.admitLocale(req, { locale: 'en' }, english()),
    ).rejects.toMatchObject({ code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED });
    expect(prisma.locale_admissions.findUnique).not.toHaveBeenCalled();
  });

  it('validates the locale tag and the script code at the transport', async () => {
    for (const locale of ['en', 'am-Ethi', 'ar-EG', 'sw-KE']) {
      expect(
        await validate(
          plainToInstance(CohortProfilesLocaleParamDto, { locale }),
        ),
      ).toEqual([]);
    }
    for (const locale of ['EN', 'english', 'en_GB', '../en']) {
      expect(
        (
          await validate(
            plainToInstance(CohortProfilesLocaleParamDto, { locale }),
          )
        ).length,
      ).toBeGreaterThan(0);
    }
    const badScript = plainToInstance(
      CohortProfilesLocaleAdmissionDto,
      english({ script: 'latin' }),
    );
    expect((await validate(badScript)).map((e) => e.property)).toContain(
      'script',
    );
  });
});
