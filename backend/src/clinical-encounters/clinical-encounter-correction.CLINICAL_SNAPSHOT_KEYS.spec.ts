import { ClinicalEncounterCorrectionService } from './clinical-encounter-correction.service';
import { CorrectClinicalEncounterDto } from './dto/correct-clinical-encounter.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * clinical-encounter-correction.helper:CLINICAL_SNAPSHOT_KEYS (FR-011, US-07.2).
 * The snapshot key list drives the stored version content and the effect
 * digest. This spec reaches it only through ClinicalEncounterCorrectionService
 * .correct(), the real write path, so no test-only caller is needed.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const ACTOR = 'user-nurse-1';
const STUDENT = 'stu-a';
const ENCOUNTER = '44444444-4444-4444-8444-444444444444';
const POLICY = '66666666-6666-4666-8666-666666666666';
const INTENT = '55555555-5555-4555-8555-555555555555';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const SNAPSHOT_KEYS = [
  'visit_date',
  'visit_time',
  'complaint',
  'status',
  'diagnosis',
  'treatment',
  'prescription',
  'temperature',
  'blood_pressure',
  'weight',
  'referred_to',
  'return_to_class',
  'notes',
];

const encounterRow = (over: Record<string, unknown> = {}) => ({
  id: ENCOUNTER,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  student_id: STUDENT,
  version_no: 1,
  visit_date: new Date('2026-06-04T00:00:00.000Z'),
  visit_time: new Date('1970-01-01T14:30:00.000Z'),
  complaint: 'Headache',
  diagnosis: 'Suspected migraine',
  treatment: null,
  prescription: null,
  temperature: null,
  blood_pressure: null,
  weight: null,
  referred_to: null,
  return_to_class: true,
  attended_by: ACTOR,
  notes: null,
  status: 'observation',
  deleted_at: null,
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  ...over,
});

const correction = (
  over: Partial<CorrectClinicalEncounterDto> = {},
): CorrectClinicalEncounterDto =>
  Object.assign(new CorrectClinicalEncounterDto(), {
    base_version: 1,
    reason: 'Correction after review',
    diagnosis: 'Tension headache',
    intent_id: INTENT,
    ...over,
  });

describe('clinical-encounter-correction.helper:CLINICAL_SNAPSHOT_KEYS', () => {
  let prisma: {
    $transaction: jest.Mock;
    clinic_visits: { findFirst: jest.Mock; updateManyAndReturn: jest.Mock };
    clinic_visit_versions: { create: jest.Mock; findFirst: jest.Mock };
    clinical_consent_policy_versions: { findFirst: jest.Mock };
    clinic_visit_items: {
      findMany: jest.Mock;
      updateMany: jest.Mock;
      create: jest.Mock;
    };
  };
  let service: ClinicalEncounterCorrectionService;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      clinic_visits: {
        findFirst: jest.fn().mockResolvedValue(encounterRow()),
        updateManyAndReturn: jest.fn(async ({ data }) => [
          encounterRow({ ...data }),
        ]),
      },
      clinic_visit_versions: {
        create: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      clinical_consent_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({ id: POLICY, version_no: 1 }),
      },
      clinic_visit_items: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue({}),
      },
    };
    service = new ClinicalEncounterCorrectionService(
      asPrisma(prisma),
      { assentForCorrection: jest.fn().mockResolvedValue(true) },
      { hasEncounterCorrectionAuthority: jest.fn().mockResolvedValue(true) },
    );
  });

  it('clinical-encounter-correction.helper:CLINICAL_SNAPSHOT_KEYS stores exactly the snapshot keys on each version', async () => {
    await service.correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction());
    const content = prisma.clinic_visit_versions.create.mock.calls[0][0].data
      .content as Record<string, unknown>;
    expect(Object.keys(content).sort()).toEqual([...SNAPSHOT_KEYS].sort());
  });

  it('clinical-encounter-correction.helper:CLINICAL_SNAPSHOT_KEYS carries a corrected correctable field into the snapshot', async () => {
    await service.correct(
      TENANT,
      ACTOR,
      SCOPE,
      ENCOUNTER,
      correction({ treatment: 'Rest and fluids', notes: 'Review tomorrow' }),
    );
    const content = prisma.clinic_visit_versions.create.mock.calls[0][0].data
      .content as Record<string, unknown>;
    expect(content).toMatchObject({
      treatment: 'Rest and fluids',
      notes: 'Review tomorrow',
      diagnosis: 'Tension headache',
    });
  });

  it('clinical-encounter-correction.helper:CLINICAL_SNAPSHOT_KEYS changes the effect digest for every correctable field', async () => {
    const digestOf = async (over: Partial<CorrectClinicalEncounterDto>) => {
      prisma.clinic_visit_versions.create.mockClear();
      await service.correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction(over));
      return prisma.clinic_visit_versions.create.mock.calls[0][0].data
        .effect_digest as string;
    };
    const base = await digestOf({});
    const changes: Array<Partial<CorrectClinicalEncounterDto>> = [
      { complaint: 'Fever' },
      { status: 'treated' },
      { treatment: 'Rest' },
      { prescription: 'Paracetamol' },
      { temperature: 37.5 },
      { blood_pressure: '120/80' },
      { weight: 30 },
      { referred_to: 'Clinic' },
      { return_to_class: false },
      { notes: 'Observed' },
    ];
    for (const change of changes) {
      expect(await digestOf(change)).not.toBe(base);
    }
  });
});
