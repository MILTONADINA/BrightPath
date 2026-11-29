import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { cohortShapeWorld } from './cohort-profiles-shape.spec-helper';
import { ProfileBudgetsService } from './profile-budgets.service';
import { ProfileEvidenceController } from './profile-evidence.controller';
import { ProfileLocaleAdmissionService } from './profile-locale-admission.service';
import type {
  CohortProfilesLocaleAdmissionDto,
  CohortProfilesRecordBudgetDto,
} from './dto/cohort-profiles-evidence.dto';

/** INV-CONTRACT-023: budget and locale admission publish their selected rows. */
const budget: CohortProfilesRecordBudgetDto = {
  intent_id: 'budget-1',
  profile_key: 'first-school-portal-v1',
  metric: 'startup',
  device: {
    model: 'Entry phone X1',
    os: 'Android 13',
    ram_mb: 3072,
    storage_gb: 32,
    browser: 'Chrome 130',
  },
  network: { name: 'slow-4g', downlink_kbps: 1600, rtt_ms: 150 },
  power_condition: 'battery 50%, saver off',
  storage_condition: '80% full',
  percentile: 75,
  sample_size: 30,
  window_start: '2026-11-01T00:00:00Z',
  window_end: '2026-11-02T00:00:00Z',
  value: '2450.5',
  unit: 'milliseconds',
  owner: 'engineering-lead',
  evidence_ref: 'lb-24/run-1',
};

const checks = {
  rtl: 'PASS',
  script_glyph: 'PASS',
  long_name: 'PASS',
  text_scale: 'PASS',
  keyboard: 'PASS',
  switch_access: 'PASS',
  screen_reader: 'PASS',
} as const;

const locale: CohortProfilesLocaleAdmissionDto = {
  intent_id: 'locale-en-1',
  surface: 'web',
  script: 'Latn',
  direction: 'ltr',
  translation_key_version: 'v1',
  untranslated_critical_keys: [],
  journeys: [
    { journey: 'login', checks, evidence_ref: 'ev-login' },
    { journey: 'recovery', checks, evidence_ref: 'ev-recovery' },
  ],
  review_kind: 'professional',
  review_ref: 'review-1',
  a11y_ref: 'a11y-1',
  wcag_level: 'WCAG_2_2_AA',
};

describe('INV-CONTRACT-023 profile evidence responses match their published DTOs', () => {
  it('recordBudget: first write (Decimal value) and the replay', async () => {
    const { prisma } = cohortShapeWorld();
    const service = new ProfileBudgetsService(prisma as never);
    const first = await service.recordBudget('actor-1', budget);
    const replay = await service.recordBudget('actor-1', budget);
    expect(JSON.parse(JSON.stringify(first))).toMatchObject({
      value: '2450.5',
    });
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(
          ProfileEvidenceController,
          'recordBudget',
          body,
        ),
      ),
    ).toEqual([]);
  });

  it('admitLocale: first write and the replay', async () => {
    const { prisma } = cohortShapeWorld();
    const service = new ProfileLocaleAdmissionService(prisma as never);
    const first = await service.admitLocale('actor-1', 'en', locale);
    const replay = await service.admitLocale('actor-1', 'en', locale);
    expect(first).toMatchObject({ outcome: 'ADMITTED', locale: 'en' });
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(ProfileEvidenceController, 'admitLocale', body),
      ),
    ).toEqual([]);
  });
});
