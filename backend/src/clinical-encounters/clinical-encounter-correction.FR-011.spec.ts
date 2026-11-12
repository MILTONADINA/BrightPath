import { ConflictException } from '@nestjs/common';
import { ClinicalEncounterCorrectionService } from './clinical-encounter-correction.service';
import { correctionDigest } from './clinical-encounter-correction.helper';
import {
  UnconfiguredClinicalAuthority,
  UnconfiguredClinicalConsent,
} from './clinical-encounter.ports';
import { CorrectClinicalEncounterDto } from './dto/correct-clinical-encounter.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-011 (INV-CONC-002, INV-CONC-008, INV-CONC-014) for encounter correction: the
 * intent is bound to the operation, actor, school, encounter, base version and
 * content by the stored effect digest. A replay of the same correction returns the
 * stored result without a second version; a reused intent for any other effect
 * conflicts without writing.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const ACTOR = 'user-nurse-1';
const OTHER_ACTOR = 'user-nurse-2';
const STUDENT = 'stu-a';
const ENCOUNTER = '44444444-4444-4444-8444-444444444444';
const POLICY = '66666666-6666-4666-8666-666666666666';
const OTHER_ENCOUNTER = '77777777-7777-4777-8777-777777777777';
const INTENT = '55555555-5555-4555-8555-555555555555';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const correction = (
  over: Partial<CorrectClinicalEncounterDto> = {},
): CorrectClinicalEncounterDto =>
  Object.assign(new CorrectClinicalEncounterDto(), {
    base_version: 1,
    reason: 'Diagnosis corrected after review',
    diagnosis: 'Tension headache',
    intent_id: INTENT,
    ...over,
  });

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

const digestFor = (
  dto: CorrectClinicalEncounterDto,
  actorId = ACTOR,
  encounterId = ENCOUNTER,
) =>
  correctionDigest(
    { tenantId: TENANT, organizationId: SCHOOL, actorId, intentId: INTENT },
    encounterId,
    dto,
  );

describe('FR-011 clinical encounter correction effect digest', () => {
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
  let consent: { assentForCorrection: jest.Mock };
  let authority: { hasEncounterCorrectionAuthority: jest.Mock };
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
    consent = { assentForCorrection: jest.fn().mockResolvedValue(true) };
    authority = {
      hasEncounterCorrectionAuthority: jest.fn().mockResolvedValue(true),
    };
    service = new ClinicalEncounterCorrectionService(
      asPrisma(prisma),
      consent,
      authority,
    );
  });

  const expectNoWrite = () => {
    expect(prisma.clinic_visits.updateManyAndReturn).not.toHaveBeenCalled();
    expect(prisma.clinic_visit_versions.create).not.toHaveBeenCalled();
  };

  it('FR-011 a correction version stores its intent id and the effect digest', async () => {
    await service.correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction());
    const data = prisma.clinic_visit_versions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      intent_id: INTENT,
      effect_digest: digestFor(correction()),
    });
    expect(data.effect_digest).toMatch(/^[0-9a-f]{64}$/);
  });

  it('FR-011 a replayed correction returns the stored result without a second version', async () => {
    prisma.clinic_visit_versions.findFirst.mockResolvedValueOnce({
      visit_id: ENCOUNTER,
      effect_digest: digestFor(correction()),
    });
    // The first correction already advanced the encounter to version 2.
    prisma.clinic_visits.findFirst.mockResolvedValueOnce(
      encounterRow({ version_no: 2, diagnosis: 'Tension headache' }),
    );
    const result = await service.correct(
      TENANT,
      ACTOR,
      SCOPE,
      ENCOUNTER,
      correction(),
    );
    expect(result).toMatchObject({ id: ENCOUNTER, replayed: true });
    expectNoWrite();
  });

  it('FR-011 a reused intent for different clinical content conflicts without writing', async () => {
    prisma.clinic_visit_versions.findFirst.mockResolvedValueOnce({
      visit_id: ENCOUNTER,
      effect_digest: digestFor(correction()),
    });
    await expect(
      service.correct(
        TENANT,
        ACTOR,
        SCOPE,
        ENCOUNTER,
        correction({ diagnosis: 'Different diagnosis' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expectNoWrite();
  });

  it('FR-011 a reused intent by another actor conflicts without writing', async () => {
    prisma.clinic_visit_versions.findFirst.mockResolvedValueOnce({
      visit_id: ENCOUNTER,
      effect_digest: digestFor(correction(), OTHER_ACTOR),
    });
    await expect(
      service.correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction()),
    ).rejects.toBeInstanceOf(ConflictException);
    expectNoWrite();
  });

  it('FR-011 a reused intent on another encounter conflicts without writing', async () => {
    prisma.clinic_visit_versions.findFirst.mockResolvedValueOnce({
      visit_id: OTHER_ENCOUNTER,
      effect_digest: digestFor(correction(), ACTOR, OTHER_ENCOUNTER),
    });
    await expect(
      service.correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction()),
    ).rejects.toBeInstanceOf(ConflictException);
    expectNoWrite();
  });

  it('FR-011 the digest changes with every bound field', () => {
    const base = digestFor(correction());
    expect(digestFor(correction({ base_version: 2 }))).not.toBe(base);
    expect(digestFor(correction({ reason: 'Other reason' }))).not.toBe(base);
    expect(digestFor(correction({ treatment: 'Rest' }))).not.toBe(base);
    expect(digestFor(correction(), OTHER_ACTOR)).not.toBe(base);
    expect(digestFor(correction(), ACTOR, OTHER_ENCOUNTER)).not.toBe(base);
    expect(digestFor(correction())).toBe(base);
  });

  it('FR-011 unconfigured authority still refuses before any replay lookup', async () => {
    const denied = new ClinicalEncounterCorrectionService(
      asPrisma(prisma),
      new UnconfiguredClinicalConsent(),
      new UnconfiguredClinicalAuthority(),
    );
    await expect(
      denied.correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction()),
    ).rejects.toThrow();
    expect(prisma.clinic_visit_versions.findFirst).not.toHaveBeenCalled();
    expectNoWrite();
  });
});
