import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ClinicalEncounterCorrectionService } from './clinical-encounter-correction.service';
import { ClinicalConsentPolicyService } from './clinical-consent-policy.service';
import { ClinicalConsentPolicyController } from './clinical-consent-policy.controller';
import { PublishConsentPolicyDto } from './dto/publish-consent-policy.dto';
import { CorrectClinicalEncounterDto } from './dto/correct-clinical-encounter.dto';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';
import { RELEASE_OPERATION_DISABLED_KEY } from '../common/decorators/release-operation-disabled.decorator';

/**
 * FR-002 (BP-HEALTH-ENCOUNTER-001) / LB-07: a clinical encounter is recorded or
 * corrected only under the school's published consent/assent policy version.
 * No policy is seeded by the platform, so with no published version every
 * operation refuses with a registered code and writes nothing. With a version,
 * the correction is recorded with that version id.
 */

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const ACTOR = 'user-nurse-1';
const STUDENT = 'stu-a';
const ENCOUNTER = '44444444-4444-4444-8444-444444444444';
const POLICY = '66666666-6666-4666-8666-666666666666';
const POLICY_V3 = '77777777-7777-4777-8777-777777777777';
const INTENT = '55555555-5555-4555-8555-555555555555';
const PUBLISH_INTENT = '88888888-8888-4888-8888-888888888888';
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

const publishDto = (over: Partial<PublishConsentPolicyDto> = {}) =>
  Object.assign(new PublishConsentPolicyDto(), {
    organization_id: SCHOOL,
    policy_ref: 'policy-record-approved-01',
    intent_id: PUBLISH_INTENT,
    ...over,
  });

describe('FR-002 clinical consent/assent policy gate', () => {
  let prisma: {
    $transaction: jest.Mock;
    clinic_visits: { findFirst: jest.Mock; updateManyAndReturn: jest.Mock };
    clinic_visit_versions: { create: jest.Mock; findFirst: jest.Mock };
    clinic_visit_items: {
      findMany: jest.Mock;
      updateMany: jest.Mock;
      create: jest.Mock;
    };
    clinical_consent_policy_versions: {
      findFirst: jest.Mock;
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
      clinic_visit_items: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue({}),
      },
      clinical_consent_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
    };
    consent = { assentForCorrection: jest.fn().mockResolvedValue(true) };
    authority = {
      hasEncounterCorrectionAuthority: jest.fn().mockResolvedValue(true),
    };
    service = new ClinicalEncounterCorrectionService(
      prisma as unknown as PrismaService,
      consent,
      authority,
    );
  });

  const expectNoWrite = () => {
    expect(prisma.clinic_visits.updateManyAndReturn).not.toHaveBeenCalled();
    expect(prisma.clinic_visit_versions.create).not.toHaveBeenCalled();
  };

  it('FR-002 registers the missing-policy refusal as a 422 ErrorCode member', () => {
    expect(ERROR_STATUS_MAP[ErrorCode.CLINICAL_CONSENT_POLICY_MISSING]).toBe(
      422,
    );
  });

  it('FR-002 with no published policy a correction is refused and writes nothing', async () => {
    const attempt = service.correct(
      TENANT,
      ACTOR,
      SCOPE,
      ENCOUNTER,
      correction(),
    );
    await expect(attempt).rejects.toBeInstanceOf(DomainException);
    await expect(attempt).rejects.toMatchObject({
      code: ErrorCode.CLINICAL_CONSENT_POLICY_MISSING,
    });
    expect(consent.assentForCorrection).not.toHaveBeenCalled();
    expectNoWrite();
  });

  it('FR-002 the policy is read for the encounter school and tenant, newest version first', async () => {
    prisma.clinical_consent_policy_versions.findFirst.mockResolvedValue({
      id: POLICY,
      version_no: 1,
    });
    await service.correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction());
    expect(
      prisma.clinical_consent_policy_versions.findFirst.mock.calls[0][0],
    ).toEqual({
      where: { tenant_id: TENANT, organization_id: SCHOOL },
      orderBy: { version_no: 'desc' },
      select: { id: true, version_no: true },
    });
  });

  it('FR-002 with a published policy the correction is recorded with that policy version id', async () => {
    prisma.clinical_consent_policy_versions.findFirst.mockResolvedValue({
      id: POLICY_V3,
      version_no: 3,
    });
    const result = await service.correct(
      TENANT,
      ACTOR,
      SCOPE,
      ENCOUNTER,
      correction(),
    );
    const version = prisma.clinic_visit_versions.create.mock.calls[0][0].data;
    expect(version).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      visit_id: ENCOUNTER,
      version_no: 2,
      consent_policy_version_id: POLICY_V3,
    });
    expect(result.replayed).toBe(false);
  });

  it('FR-002 a policy that is present but without learner assent still writes nothing', async () => {
    prisma.clinical_consent_policy_versions.findFirst.mockResolvedValue({
      id: POLICY,
      version_no: 1,
    });
    consent.assentForCorrection.mockResolvedValue(false);
    await expect(
      service.correct(TENANT, ACTOR, SCOPE, ENCOUNTER, correction()),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expectNoWrite();
  });

  describe('publishing a policy version', () => {
    let publisher: ClinicalConsentPolicyService;

    beforeEach(() => {
      publisher = new ClinicalConsentPolicyService(
        prisma as unknown as PrismaService,
      );
    });

    it('FR-002 the first publication for a school is version 1, attributed to the actor', async () => {
      const row = {
        id: POLICY,
        organization_id: SCHOOL,
        version_no: 1,
        policy_ref: 'policy-record-approved-01',
        published_at: new Date('2026-11-10T13:30:00.000Z'),
      };
      prisma.clinical_consent_policy_versions.create.mockResolvedValue(row);
      const result = await publisher.publish(
        TENANT,
        ACTOR,
        SCOPE,
        publishDto(),
      );
      const data =
        prisma.clinical_consent_policy_versions.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version_no: 1,
        policy_ref: 'policy-record-approved-01',
        published_by: ACTOR,
        intent_id: PUBLISH_INTENT,
      });
      expect(data.effect_digest).toMatch(/^[0-9a-f]{64}$/);
      expect(result).toMatchObject({
        id: POLICY,
        version_no: 1,
        replayed: false,
      });
    });

    it('FR-002 a later publication appends the next version number', async () => {
      prisma.clinical_consent_policy_versions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ version_no: 3 });
      prisma.clinical_consent_policy_versions.create.mockResolvedValue({
        id: POLICY_V3,
        organization_id: SCHOOL,
        version_no: 4,
        policy_ref: 'policy-record-approved-01',
        published_at: new Date('2026-11-10T13:30:00.000Z'),
      });
      await publisher.publish(TENANT, ACTOR, SCOPE, publishDto());
      expect(
        prisma.clinical_consent_policy_versions.create.mock.calls[0][0].data
          .version_no,
      ).toBe(4);
    });

    it('FR-002 replaying the same intent returns the stored version and writes nothing', async () => {
      const digestRow = {
        id: POLICY,
        organization_id: SCHOOL,
        version_no: 1,
        policy_ref: 'policy-record-approved-01',
        published_at: new Date('2026-11-10T13:30:00.000Z'),
      };
      prisma.clinical_consent_policy_versions.create.mockResolvedValue(
        digestRow,
      );
      await publisher.publish(TENANT, ACTOR, SCOPE, publishDto());
      const stored =
        prisma.clinical_consent_policy_versions.create.mock.calls[0][0].data;
      prisma.clinical_consent_policy_versions.findFirst.mockResolvedValue({
        ...digestRow,
        effect_digest: stored.effect_digest,
      });
      prisma.clinical_consent_policy_versions.create.mockClear();
      const replay = await publisher.publish(
        TENANT,
        ACTOR,
        SCOPE,
        publishDto(),
      );
      expect(replay).toMatchObject({ id: POLICY, replayed: true });
      expect(
        prisma.clinical_consent_policy_versions.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-002 reusing an intent for a different policy reference is a conflict', async () => {
      prisma.clinical_consent_policy_versions.findFirst.mockResolvedValue({
        id: POLICY,
        organization_id: SCHOOL,
        version_no: 1,
        policy_ref: 'policy-record-approved-01',
        published_at: new Date('2026-11-10T13:30:00.000Z'),
        effect_digest: 'a'.repeat(64),
      });
      await expect(
        publisher.publish(TENANT, ACTOR, SCOPE, publishDto()),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(
        prisma.clinical_consent_policy_versions.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-002 a school outside the actor scope is refused and nothing is written', async () => {
      await expect(
        publisher.publish(
          TENANT,
          ACTOR,
          SCOPE,
          publishDto({ organization_id: OTHER_SCHOOL }),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        prisma.clinical_consent_policy_versions.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-002 the publish route is release-gated, so no success path is reachable', () => {
      expect(
        Reflect.getMetadata(
          RELEASE_OPERATION_DISABLED_KEY,
          ClinicalConsentPolicyController,
        ),
      ).toBe('clinical-consent-policy-publish');
    });
  });
});
