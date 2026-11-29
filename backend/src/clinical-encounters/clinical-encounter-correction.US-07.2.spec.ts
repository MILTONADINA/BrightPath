import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ClinicalEncounterCorrectionService } from './clinical-encounter-correction.service';
import {
  UnconfiguredClinicalAuthority,
  UnconfiguredClinicalConsent,
} from './clinical-encounter.ports';
import { CorrectClinicalEncounterDto } from './dto/correct-clinical-encounter.dto';
import type { PrismaService } from '../prisma/prisma.service';
import { ClinicalEncountersController } from './clinical-encounters.controller';
import { RELEASE_OPERATION_DISABLED_KEY } from '../common/decorators/release-operation-disabled.decorator';

/**
 * US-07.2 (BP-HEALTH-ENCOUNTER-001): a clinical encounter is corrected as a new,
 * attributable version. The base version must still be current, the actor must
 * hold the clinical capability, consent/assent is read at commit, and a
 * cross-school or unknown encounter answers one identical not-found body.
 */

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const ACTOR = 'user-nurse-1';
const STUDENT = 'stu-a';
const ENCOUNTER = '44444444-4444-4444-8444-444444444444';
const POLICY = '66666666-6666-4666-8666-666666666666';
const INTENT = '55555555-5555-4555-8555-555555555555';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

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
    reason: 'Diagnosis corrected after review',
    diagnosis: 'Tension headache',
    intent_id: INTENT,
    ...over,
  });

describe('US-07.2 clinical encounter correction', () => {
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
          encounterRow({ ...data, version_no: data.version_no }),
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
      prisma as PrismaService,
      consent,
      authority,
    );
  });

  const expectNoWrite = () => {
    expect(prisma.clinic_visits.updateManyAndReturn).not.toHaveBeenCalled();
    expect(prisma.clinic_visit_versions.create).not.toHaveBeenCalled();
  };

  it('US-07.2 the correction route is release-gated, so no success path is reachable', () => {
    expect(
      Reflect.getMetadata(
        RELEASE_OPERATION_DISABLED_KEY,
        ClinicalEncountersController,
      ),
    ).toBe('clinical-encounter-correction');
  });

  it('US-07.2 unconfigured consent and clinical authority fail closed', async () => {
    const denied = new ClinicalEncounterCorrectionService(
      prisma as PrismaService,
      new UnconfiguredClinicalConsent(),
      new UnconfiguredClinicalAuthority(),
    );
    await expect(
      denied.correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expectNoWrite();
  });

  it('US-07.2 a role without clinical correction authority writes nothing', async () => {
    authority.hasEncounterCorrectionAuthority.mockResolvedValue(false);
    await expect(
      service.correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(consent.assentForCorrection).not.toHaveBeenCalled();
    expectNoWrite();
  });

  it('US-07.2 a correction without recorded learner assent is refused (422)', async () => {
    consent.assentForCorrection.mockResolvedValue(false);
    await expect(
      service.correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction()),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expectNoWrite();
  });

  it('US-07.2 a stale base version is refused (409) and nothing is written', async () => {
    await expect(
      service.correct(
        TENANT,
        ACTOR,
        SCOPE,
        ENCOUNTER,
        correction({ base_version: 2 }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expectNoWrite();
  });

  it('US-07.2 another school answers the same body as an unknown encounter', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValueOnce(
      encounterRow({ organization_id: OTHER_SCHOOL }),
    );
    const foreign = await service
      .correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction())
      .catch((e: unknown) => e);
    prisma.clinic_visits.findFirst.mockResolvedValueOnce(null);
    const unknown = await service
      .correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction())
      .catch((e: unknown) => e);
    expect(foreign).toBeInstanceOf(NotFoundException);
    expect(unknown).toBeInstanceOf(NotFoundException);
    expect((foreign as NotFoundException).getResponse()).toEqual(
      (unknown as NotFoundException).getResponse(),
    );
    expectNoWrite();
  });

  it('US-07.2 a valid correction appends an attributable version and advances the encounter', async () => {
    const result = await service.correct(
      TENANT,
      ACTOR,
      SCOPE,
      ENCOUNTER,
      correction(),
    );
    // An erasure-restricted encounter is not found, so it is never corrected.
    expect(prisma.clinic_visits.findFirst.mock.calls[0][0].where).toEqual({
      id: ENCOUNTER,
      tenant_id: TENANT,
      deleted_at: null,
      restricted_at: null,
    });
    const where =
      prisma.clinic_visits.updateManyAndReturn.mock.calls[0][0].where;
    expect(where).toEqual({
      id: ENCOUNTER,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: STUDENT,
      version_no: 1,
      deleted_at: null,
      restricted_at: null,
    });
    const version = prisma.clinic_visit_versions.create.mock.calls[0][0].data;
    expect(version).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      visit_id: ENCOUNTER,
      version_no: 2,
      base_version_no: 1,
      actor_id: ACTOR,
      reason: 'Diagnosis corrected after review',
    });
    expect(version.content.diagnosis).toBe('Tension headache');
    expect(result.id).toBe(ENCOUNTER);
    expect(result.version_no).toBe(2);
  });

  it('US-07.2 a lost compare-and-swap under concurrent correction is a conflict with no version row', async () => {
    prisma.clinic_visits.updateManyAndReturn.mockResolvedValueOnce([]);
    await expect(
      service.correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinic_visit_versions.create).not.toHaveBeenCalled();
  });
});
