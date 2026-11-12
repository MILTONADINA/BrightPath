import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { ClinicalMedicationAdministrationService } from './medication-administration.service';
import { ClinicalMedicationAdministrationController } from './clinical-medication-administrations.controller';
import {
  UnconfiguredMedicationAdministrationPolicy,
  type MedicationAdministrationPolicy,
  type MedicationAdministrationPolicyPort,
} from './clinical-medication.ports';
import { administrationDigest } from './medication.helper';
import { RecordMedicationAdministrationDto } from './dto/record-medication-administration.dto';
import { RELEASE_OPERATION_DISABLED_KEY } from '../common/decorators/release-operation-disabled.decorator';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * US-07.4 / FR-004 (BP-HEALTH-MEDICATION-ADMINISTER-001, -AC-001): an administration
 * is a distinct event against the exact current order version for the exact learner,
 * after every required check is confirmed. A replay collapses to one event; a second
 * dose inside the safe interval is refused; an unrecorded dose is never proof of none.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const NURSE = 'user-nurse-1';
const LEARNER = 'stu-a';
const ORDER = '22222222-2222-4222-8222-222222222222';
const GROUP = '33333333-3333-4333-8333-333333333333';
const INTENT = '44444444-4444-4444-8444-444444444444';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const REQUIRED = ['identity-check', 'allergy-confirmed'];

const adminDto = (over: Partial<RecordMedicationAdministrationDto> = {}) =>
  Object.assign(new RecordMedicationAdministrationDto(), {
    learner_id: LEARNER,
    intent_id: INTENT,
    order_version: 1,
    checks: [
      { check_code: 'identity-check', passed: true },
      { check_code: 'allergy-confirmed', passed: true },
    ],
    ...over,
  });

const POLICY: MedicationAdministrationPolicy = {
  canAdminister: true,
  requiredChecks: REQUIRED,
  safeIntervalMinutes: 240,
};

const currentOrder = {
  id: ORDER,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  learner_id: LEARNER,
  order_group_id: GROUP,
  version_no: 1,
};

describe('US-07.4 / FR-004 medication administration', () => {
  let prisma: {
    clinical_medication_orders: { findFirst: jest.Mock };
    clinical_medication_administrations: {
      findFirst: jest.Mock;
      create: jest.Mock;
    };
  };
  let policies: MedicationAdministrationPolicyPort;
  let service: ClinicalMedicationAdministrationService;

  beforeEach(() => {
    prisma = {
      clinical_medication_orders: {
        // Current version lookup returns the same order row for group and id.
        findFirst: jest.fn().mockResolvedValue(currentOrder),
      },
      clinical_medication_administrations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({ id: 'admin-1', ...data })),
      },
    };
    policies = {
      administrationPolicy: jest.fn().mockResolvedValue(POLICY),
    };
    service = new ClinicalMedicationAdministrationService(
      asPrisma(prisma),
      policies,
    );
  });

  it('US-07.4 the administration route is release-gated, so no success path is reachable', () => {
    expect(
      Reflect.getMetadata(
        RELEASE_OPERATION_DISABLED_KEY,
        ClinicalMedicationAdministrationController,
      ),
    ).toBe('clinical-medication-administration');
  });

  it('US-07.4 with no administration policy configured, nothing is administered', async () => {
    const denied = new ClinicalMedicationAdministrationService(
      asPrisma(prisma),
      new UnconfiguredMedicationAdministrationPolicy(),
    );
    await expect(
      denied.record(TENANT, NURSE, SCOPE, ORDER, adminDto()),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.CLINICAL_ADMINISTRATION_POLICY_MISSING },
    });
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
  });

  it('US-07.4 an order outside the actor school, or an unknown order, answers not-found', async () => {
    prisma.clinical_medication_orders.findFirst.mockResolvedValueOnce({
      ...currentOrder,
      organization_id: OTHER_SCHOOL,
    });
    await expect(
      service.record(TENANT, NURSE, SCOPE, ORDER, adminDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.clinical_medication_orders.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.record(TENANT, NURSE, SCOPE, ORDER, adminDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
  });

  it('US-07.4 a wrong learner is refused and nothing is recorded', async () => {
    await expect(
      service.record(
        TENANT,
        NURSE,
        SCOPE,
        ORDER,
        adminDto({ learner_id: 'stu-b' }),
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.CLINICAL_WRONG_LEARNER },
    });
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
  });

  it('US-07.4 a stale order version is refused (ORDER_VERSION_STALE) and nothing is recorded', async () => {
    await expect(
      service.record(
        TENANT,
        NURSE,
        SCOPE,
        ORDER,
        adminDto({ order_version: 2 }),
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.CLINICAL_ORDER_VERSION_STALE },
    });
    prisma.clinical_medication_orders.findFirst.mockResolvedValueOnce(
      currentOrder,
    );
    prisma.clinical_medication_orders.findFirst.mockResolvedValueOnce({
      id: 'order-v2',
    });
    await expect(
      service.record(TENANT, NURSE, SCOPE, ORDER, adminDto()),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.CLINICAL_ORDER_VERSION_STALE },
    });
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
  });

  it('US-07.4 an actor without administering authority is refused', async () => {
    policies.administrationPolicy = jest
      .fn()
      .mockResolvedValue({ ...POLICY, canAdminister: false });
    service = new ClinicalMedicationAdministrationService(
      asPrisma(prisma),
      policies,
    );
    await expect(
      service.record(TENANT, NURSE, SCOPE, ORDER, adminDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
  });

  it('US-07.4 a missing or unconfirmed required check is refused (CHECK_MISSING)', async () => {
    await expect(
      service.record(
        TENANT,
        NURSE,
        SCOPE,
        ORDER,
        adminDto({
          checks: [{ check_code: 'identity-check', passed: true }],
        }),
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.CLINICAL_CHECK_MISSING },
    });
    await expect(
      service.record(
        TENANT,
        NURSE,
        SCOPE,
        ORDER,
        adminDto({
          checks: [
            { check_code: 'identity-check', passed: true },
            { check_code: 'allergy-confirmed', passed: false },
          ],
        }),
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.CLINICAL_CHECK_MISSING },
    });
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
  });

  it('US-07.4 the CHECK_MISSING refusal names the configured checks still unconfirmed and flags a failed check', async () => {
    await expect(
      service.record(
        TENANT,
        NURSE,
        SCOPE,
        ORDER,
        adminDto({
          checks: [{ check_code: 'identity-check', passed: true }],
        }),
      ),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.CLINICAL_CHECK_MISSING,
        details: {
          missing_check_codes: ['allergy-confirmed'],
          a_check_failed: false,
        },
      },
    });
    await expect(
      service.record(
        TENANT,
        NURSE,
        SCOPE,
        ORDER,
        adminDto({
          checks: [
            { check_code: 'identity-check', passed: true },
            { check_code: 'allergy-confirmed', passed: false },
          ],
        }),
      ),
    ).rejects.toMatchObject({
      response: {
        details: {
          missing_check_codes: ['allergy-confirmed'],
          a_check_failed: true,
        },
      },
    });
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
  });

  it('US-07.4 a valid administration is a distinct event that references the exact order version', async () => {
    const result = await service.record(
      TENANT,
      NURSE,
      SCOPE,
      ORDER,
      adminDto(),
    );
    expect(result).toEqual({
      id: 'admin-1',
      outcome: 'administered',
      replayed: false,
    });
    expect(result.id).not.toBe(ORDER);
    const data = prisma.clinical_medication_administrations.create.mock
      .calls[0][0].data as Record<string, unknown>;
    expect(data).toMatchObject({
      order_id: ORDER,
      order_group_id: GROUP,
      order_version_no: 1,
      administered_by: NURSE,
      learner_id: LEARNER,
    });
  });

  it('US-07.4 a second dose inside the safe interval is a duplicate dose and writes nothing', async () => {
    prisma.clinical_medication_administrations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'admin-0' });
    await expect(
      service.record(TENANT, NURSE, SCOPE, ORDER, adminDto()),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.CLINICAL_DUPLICATE_DOSE },
    });
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
  });

  it('US-07.4 a replay of the same intent collapses to the one administration; a different one conflicts', async () => {
    const digest = administrationDigest(
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        actorId: NURSE,
        intentId: INTENT,
      },
      LEARNER,
      ORDER,
      1,
      adminDto().checks,
    );
    prisma.clinical_medication_administrations.findFirst.mockResolvedValue({
      id: 'admin-1',
      effect_digest: digest,
    });
    await expect(
      service.record(TENANT, NURSE, SCOPE, ORDER, adminDto()),
    ).resolves.toEqual({
      id: 'admin-1',
      outcome: 'administered',
      replayed: true,
    });
    await expect(
      service.record(
        TENANT,
        NURSE,
        SCOPE,
        ORDER,
        adminDto({
          checks: [
            { check_code: 'identity-check', passed: true },
            { check_code: 'allergy-confirmed', passed: true },
            { check_code: 'extra-check', passed: true },
          ],
        }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
  });
});
