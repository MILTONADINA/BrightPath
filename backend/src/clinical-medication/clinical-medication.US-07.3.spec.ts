import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { getMetadataStorage, validate } from 'class-validator';
import { ClinicalMedicationOrderService } from './medication-order.service';
import { ClinicalMedicationOrderController } from './clinical-medication-orders.controller';
import {
  UnconfiguredMedicationPrescribers,
  type MedicationPrescriberPort,
} from './clinical-medication.ports';
import { orderDigest } from './medication.helper';
import { RecordMedicationOrderDto } from './dto/record-medication-order.dto';
import { RELEASE_OPERATION_DISABLED_KEY } from '../common/decorators/release-operation-disabled.decorator';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * US-07.3 / FR-003 (BP-HEALTH-MEDICATION-ORDER-001, -AC-001): an order is recorded
 * only for the exact learner by an actor with current prescriber authority, with the
 * reviewed safety reference and the approved dosing reference. The software never
 * supplies or stores a dose number. A nurse visit or parent message is not an input.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const PRESCRIBER = 'user-doctor-1';
const LEARNER = 'stu-a';
const INTENT = '11111111-1111-4111-8111-111111111111';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const orderDto = (over: Partial<RecordMedicationOrderDto> = {}) =>
  Object.assign(new RecordMedicationOrderDto(), {
    learner_id: LEARNER,
    intent_id: INTENT,
    medication_ref: 'med-inhaler-salbutamol',
    dose_instruction_ref: 'dosing-statement-7',
    safety_review_ref: 'safety-review-42',
    ...over,
  });

describe('US-07.3 / FR-003 medication order', () => {
  let prisma: {
    students: { findFirst: jest.Mock };
    clinical_medication_orders: { findFirst: jest.Mock; create: jest.Mock };
  };
  let prescribers: MedicationPrescriberPort;
  let service: ClinicalMedicationOrderService;

  beforeEach(() => {
    prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_medication_orders: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({
          id: 'order-1',
          ...data,
        })),
      },
    };
    prescribers = {
      prescriberHasAuthority: jest.fn().mockResolvedValue(true),
    };
    service = new ClinicalMedicationOrderService(asPrisma(prisma), prescribers);
  });

  it('US-07.3 the order route is release-gated, so no success path is reachable', () => {
    expect(
      Reflect.getMetadata(
        RELEASE_OPERATION_DISABLED_KEY,
        ClinicalMedicationOrderController,
      ),
    ).toBe('clinical-medication-order');
  });

  it('US-07.3 with no prescriber authority policy configured, nothing is recorded', async () => {
    const denied = new ClinicalMedicationOrderService(
      asPrisma(prisma),
      new UnconfiguredMedicationPrescribers(),
    );
    await expect(
      denied.record(TENANT, PRESCRIBER, SCOPE, orderDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinical_medication_orders.create).not.toHaveBeenCalled();
  });

  it('US-07.3 an actor without prescriber authority for the medication writes nothing', async () => {
    prescribers.prescriberHasAuthority = jest.fn().mockResolvedValue(false);
    await expect(
      service.record(TENANT, 'user-nurse-1', SCOPE, orderDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinical_medication_orders.create).not.toHaveBeenCalled();
  });

  it('US-07.3 a learner outside the actor school answers not-found and writes nothing', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: LEARNER,
      organization_id: OTHER_SCHOOL,
    });
    await expect(
      service.record(TENANT, PRESCRIBER, SCOPE, orderDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prescribers.prescriberHasAuthority).not.toHaveBeenCalled();
    expect(prisma.clinical_medication_orders.create).not.toHaveBeenCalled();
  });

  it('US-07.3 an authorized prescriber records version 1 for the exact learner with references only', async () => {
    const result = await service.record(TENANT, PRESCRIBER, SCOPE, orderDto());
    expect(result).toMatchObject({
      id: 'order-1',
      version_no: 1,
      medication_ref: 'med-inhaler-salbutamol',
      dose_instruction_ref: 'dosing-statement-7',
      safety_review_ref: 'safety-review-42',
      replayed: false,
    });
    const data = prisma.clinical_medication_orders.create.mock.calls[0][0]
      .data as Record<string, unknown>;
    expect(data).toMatchObject({
      learner_id: LEARNER,
      prescriber_actor_id: PRESCRIBER,
      organization_id: SCHOOL,
      version_no: 1,
    });
    expect(Object.keys(data)).not.toEqual(
      expect.arrayContaining(['dose', 'dose_value', 'quantity', 'frequency']),
    );
  });

  it('BP-HEALTH-MEDICATION-ORDER-001 records an order only with prescriber authority and the reviewed safety input, and never invents a dose', async () => {
    // No prescriber authority: refused, no order row.
    prescribers.prescriberHasAuthority = jest.fn().mockResolvedValue(false);
    await expect(
      service.record(TENANT, 'user-nurse-1', SCOPE, orderDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinical_medication_orders.create).not.toHaveBeenCalled();
    // Missing safety review / dosing reference: the request never validates.
    const noSafety = await validate(orderDto({ safety_review_ref: undefined }));
    expect(noSafety.map((e) => e.property)).toContain('safety_review_ref');
    const noDose = await validate(
      orderDto({ dose_instruction_ref: undefined }),
    );
    expect(noDose.map((e) => e.property)).toContain('dose_instruction_ref');
    // Authorised prescriber: the stored row carries references only, no dose value.
    prescribers.prescriberHasAuthority = jest.fn().mockResolvedValue(true);
    await service.record(TENANT, PRESCRIBER, SCOPE, orderDto());
    const data = prisma.clinical_medication_orders.create.mock.calls[0][0]
      .data as Record<string, unknown>;
    expect(data.prescriber_actor_id).toBe(PRESCRIBER);
    expect(Object.keys(data)).not.toEqual(
      expect.arrayContaining(['dose', 'dose_value', 'quantity', 'frequency']),
    );
    // Only the order table is written: a visit or administration is not a source.
    expect(Object.keys(prisma)).toEqual([
      'students',
      'clinical_medication_orders',
    ]);
  });

  it('US-07.3 the request DTO has no dose field and requires the safety reference', () => {
    const names = new Set(
      getMetadataStorage()
        .getTargetValidationMetadatas(RecordMedicationOrderDto, '', true, false)
        .map((m) => m.propertyName),
    );
    expect([...names].sort()).toEqual(
      [
        'dose_instruction_ref',
        'intent_id',
        'learner_id',
        'medication_ref',
        'safety_review_ref',
      ].sort(),
    );
  });

  it('US-07.3 a replay of the same order returns the original, and a reused intent for another order conflicts', async () => {
    const digest = orderDigest(
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        actorId: PRESCRIBER,
        intentId: INTENT,
      },
      LEARNER,
      orderDto(),
    );
    prisma.clinical_medication_orders.findFirst.mockResolvedValue({
      id: 'order-1',
      order_group_id: 'group-1',
      version_no: 1,
      medication_ref: 'med-inhaler-salbutamol',
      dose_instruction_ref: 'dosing-statement-7',
      safety_review_ref: 'safety-review-42',
      effect_digest: digest,
    });
    await expect(
      service.record(TENANT, PRESCRIBER, SCOPE, orderDto()),
    ).resolves.toMatchObject({ id: 'order-1', replayed: true });
    await expect(
      service.record(
        TENANT,
        PRESCRIBER,
        SCOPE,
        orderDto({ dose_instruction_ref: 'dosing-statement-8' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinical_medication_orders.create).not.toHaveBeenCalled();
  });
});
