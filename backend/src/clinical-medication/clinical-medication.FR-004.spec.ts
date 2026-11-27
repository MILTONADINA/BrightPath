import { ConflictException, HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { PATH_METADATA } from '@nestjs/common/constants';
import { ClinicalMedicationAdministrationService } from './medication-administration.service';
import { ClinicalMedicationOrderService } from './medication-order.service';
import { ClinicalMedicationAdministrationController } from './clinical-medication-administrations.controller';
import { ClinicalMedicationOrderController } from './clinical-medication-orders.controller';
import type {
  MedicationAdministrationPolicy,
  MedicationAdministrationPolicyPort,
  MedicationPrescriberPort,
} from './clinical-medication.ports';
import { RecordMedicationAdministrationDto } from './dto/record-medication-administration.dto';
import { RecordMedicationOrderDto } from './dto/record-medication-order.dto';
import {
  toClinicalEncounterDto,
  toMedicationOrderListItem,
} from '../clinic-visits/clinical.helper';
import { ClinicalProjection } from '../clinic-visits/dto/clinical.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-004 (BP-HEALTH-MEDICATION-ADMINISTER-001, -AC-001): an administration is a
 * distinct authorized event, recorded only by an explicit POST against the current
 * order version and the confirmed safety checks. Wrong learner/order/version, a
 * duplicate replay and a missing check refuse the event; an omitted capture is
 * unknown, never "not treated"; every query names the tenant and the leaf school.
 *
 * These cases go through the controller and a stateful Prisma mock; the
 * US-07.4 spec covers the service decisions one by one.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-fr004';
const SCHOOL = 'school-leaf-a';
const NURSE = 'user-nurse-fr004';
const LEARNER = '11111111-1111-4111-8111-111111111111';
const OTHER_LEARNER = '11111111-1111-4111-8111-999999999999';
const ORDER_V1 = '22222222-2222-4222-8222-222222222221';
const ORDER_V2 = '22222222-2222-4222-8222-222222222222';
const GROUP = '33333333-3333-4333-8333-333333333333';
const INTENT = '44444444-4444-4444-8444-444444444444';

const POLICY: MedicationAdministrationPolicy = {
  canAdminister: true,
  requiredChecks: ['right-learner', 'right-dose', 'allergy-reviewed'],
  safeIntervalMinutes: 360,
};

const order = (id: string, version_no: number) => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  learner_id: LEARNER,
  order_group_id: GROUP,
  version_no,
  prescriber_actor_id: 'user-doctor-1',
  intent_id: `intent-${id}`,
  medication_ref: 'med-ref-1',
  dose_instruction_ref: 'dose-ref-1',
  safety_review_ref: 'review-ref-1',
  effect_digest: 'order-digest',
  created_at: new Date('2026-11-12T08:00:00Z'),
});

const allChecks = () => [
  { check_code: 'right-learner', passed: true },
  { check_code: 'right-dose', passed: true },
  { check_code: 'allergy-reviewed', passed: true },
];

const dto = (over: Partial<RecordMedicationAdministrationDto> = {}) =>
  Object.assign(new RecordMedicationAdministrationDto(), {
    learner_id: LEARNER,
    intent_id: INTENT,
    order_version: 2,
    checks: allChecks(),
    ...over,
  });

type Where = Record<string, unknown>;

/** A small in-memory store: two order versions in one group, administrations appended. */
function makeStore() {
  const orders = [order(ORDER_V1, 1), order(ORDER_V2, 2)];
  const administrations: Record<string, unknown>[] = [];
  const orderWheres: Where[] = [];
  const administrationWheres: Where[] = [];
  const matches = (row: Record<string, unknown>, where: Where) =>
    Object.entries(where).every(([k, v]) =>
      v !== null && typeof v === 'object' && !(v instanceof Date)
        ? true // range filters (created_at gte): treat as matching
        : row[k] === v,
    );
  const prisma = {
    clinical_medication_orders: {
      findFirst: jest.fn(
        async ({ where, orderBy }: { where: Where; orderBy?: unknown }) => {
          orderWheres.push(where);
          const hits = orders.filter((o) => matches(o, where));
          if (orderBy) hits.sort((a, b) => b.version_no - a.version_no);
          return hits[0] ?? null;
        },
      ),
      create: jest.fn(),
    },
    clinical_medication_administrations: {
      findFirst: jest.fn(async ({ where }: { where: Where }) => {
        administrationWheres.push(where);
        return administrations.find((a) => matches(a, where)) ?? null;
      }),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `admin-${administrations.length + 1}`,
          ...data,
          created_at: new Date(),
        };
        administrations.push(row);
        return row;
      }),
    },
  };
  return { prisma, administrations, orderWheres, administrationWheres };
}

const req = () =>
  ({
    user: { tenant_id: TENANT, sub: NURSE },
    organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
  }) as never;

async function refusalOf(p: Promise<unknown>) {
  const err = await p.then(
    () => {
      throw new Error('expected a refusal');
    },
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(HttpException);
  const ex = err as HttpException;
  return {
    status: ex.getStatus(),
    body: ex.getResponse() as Record<string, unknown>,
  };
}

describe('FR-004 medication administration is a distinct, checked, scoped event', () => {
  let store: ReturnType<typeof makeStore>;
  let policies: { administrationPolicy: jest.Mock };
  let controller: ClinicalMedicationAdministrationController;

  beforeEach(() => {
    store = makeStore();
    policies = { administrationPolicy: jest.fn().mockResolvedValue(POLICY) };
    controller = new ClinicalMedicationAdministrationController(
      new ClinicalMedicationAdministrationService(
        asPrisma(store.prisma),
        policies as MedicationAdministrationPolicyPort,
      ),
    );
  });

  it('FR-004 an order is not an administration: recording an order writes no administration row', async () => {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_medication_orders: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({ id: ORDER_V1, ...data })),
      },
      clinical_medication_administrations: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
    };
    const prescribers: MedicationPrescriberPort = {
      prescriberHasAuthority: jest.fn().mockResolvedValue(true),
    };
    const orders = new ClinicalMedicationOrderService(
      asPrisma(prisma),
      prescribers,
    );
    const result = await orders.record(
      TENANT,
      'user-doctor-1',
      { tenantWide: false, organizationIds: [SCHOOL] },
      Object.assign(new RecordMedicationOrderDto(), {
        learner_id: LEARNER,
        intent_id: '55555555-5555-4555-8555-555555555555',
        medication_ref: 'med-ref-1',
        dose_instruction_ref: 'dose-ref-1',
        safety_review_ref: 'review-ref-1',
      }),
    );
    expect(result).not.toHaveProperty('administered');
    expect(result).not.toHaveProperty('outcome');
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
    expect(
      prisma.clinical_medication_administrations.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('FR-004 an order projection carries no administered state, and only the explicit POST route records one', () => {
    const item = toMedicationOrderListItem(
      order(
        ORDER_V2,
        2,
      ) as unknown as Prisma.clinical_medication_ordersGetPayload<
        Record<string, never>
      >,
      ClinicalProjection.CLINICAL,
    );
    const keys = [
      ...Object.keys(item),
      ...Object.keys(item.clinical ?? {}),
    ].join(',');
    expect(keys).not.toMatch(/administ|given|dose_given|treated/i);

    // The administration is reachable only through POST :orderId/administrations.
    expect(
      Reflect.getMetadata(
        PATH_METADATA,
        ClinicalMedicationAdministrationController.prototype.record,
      ),
    ).toBe(':orderId/administrations');
    const orderRoutes = Object.getOwnPropertyNames(
      ClinicalMedicationOrderController.prototype,
    )
      .map((name) =>
        Reflect.getMetadata(
          PATH_METADATA,
          (
            ClinicalMedicationOrderController.prototype as unknown as Record<
              string,
              object
            >
          )[name],
        ),
      )
      .filter((p): p is string => typeof p === 'string');
    expect(orderRoutes.join(',')).not.toMatch(/administ/);
  });

  it('FR-004 a wrong learner refuses with the typed 422 code before the policy is consulted', async () => {
    const { status, body } = await refusalOf(
      controller.record(ORDER_V2, dto({ learner_id: OTHER_LEARNER }), req()),
    );
    expect(status).toBe(422);
    expect(body.code).toBe(ErrorCode.CLINICAL_WRONG_LEARNER);
    expect(policies.administrationPolicy).not.toHaveBeenCalled();
    expect(store.administrations).toHaveLength(0);
  });

  it('FR-004 a superseded order version refuses with ORDER_VERSION_STALE (422), even when the request names it exactly', async () => {
    // The nurse read version 1, but version 2 now exists in the same order group.
    const { status, body } = await refusalOf(
      controller.record(ORDER_V1, dto({ order_version: 1 }), req()),
    );
    expect(status).toBe(422);
    expect(body.code).toBe(ErrorCode.CLINICAL_ORDER_VERSION_STALE);
    // Naming a version the order does not hold is stale too.
    const second = await refusalOf(
      controller.record(ORDER_V2, dto({ order_version: 3 }), req()),
    );
    expect(second.body.code).toBe(ErrorCode.CLINICAL_ORDER_VERSION_STALE);
    expect(policies.administrationPolicy).not.toHaveBeenCalled();
    expect(store.administrations).toHaveLength(0);
  });

  it('FR-004 a missing required check refuses with CHECK_MISSING (422) and echoes only configured codes', async () => {
    const { status, body } = await refusalOf(
      controller.record(
        ORDER_V2,
        dto({
          checks: [
            { check_code: 'right-learner', passed: true },
            { check_code: 'free text the nurse typed', passed: true },
          ],
        }),
        req(),
      ),
    );
    expect(status).toBe(422);
    expect(body.code).toBe(ErrorCode.CLINICAL_CHECK_MISSING);
    expect(body.details).toEqual({
      missing_check_codes: ['right-dose', 'allergy-reviewed'],
      a_check_failed: false,
    });
    expect(JSON.stringify(body)).not.toContain('free text the nurse typed');
    expect(store.administrations).toHaveLength(0);
  });

  it('FR-004 a duplicate replay with the same intent and payload collapses to one recorded event', async () => {
    const first = await controller.record(ORDER_V2, dto(), req());
    const second = await controller.record(ORDER_V2, dto(), req());
    expect(first).toEqual({
      id: 'admin-1',
      outcome: 'administered',
      replayed: false,
    });
    expect(second).toEqual({
      id: 'admin-1',
      outcome: 'administered',
      replayed: true,
    });
    expect(store.administrations).toHaveLength(1);
    expect(
      store.prisma.clinical_medication_administrations.create,
    ).toHaveBeenCalledTimes(1);
  });

  it('FR-004 the same intent key with a different payload is refused as a conflict, not recorded and not treated as a learner mismatch', async () => {
    await controller.record(ORDER_V2, dto(), req());
    // Same key, other learner: the key binding answers before any target check.
    await expect(
      controller.record(ORDER_V2, dto({ learner_id: OTHER_LEARNER }), req()),
    ).rejects.toBeInstanceOf(ConflictException);
    // Same key, other order version.
    await expect(
      controller.record(ORDER_V1, dto({ order_version: 1 }), req()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(store.administrations).toHaveLength(1);
  });

  it('FR-004 a lost race on the intent key surfaces as a conflict, never as a second event', async () => {
    const race = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      { code: 'P2002', clientVersion: 'test' },
    );
    store.prisma.clinical_medication_administrations.create.mockRejectedValueOnce(
      race,
    );
    await expect(
      controller.record(ORDER_V2, dto(), req()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(store.administrations).toHaveLength(0);
  });

  it('FR-004 an omitted capture is unknown, never "not treated": a refusal writes no negative fact and an unrecorded treatment reads as null', async () => {
    await refusalOf(controller.record(ORDER_V2, dto({ checks: [] }), req()));
    // No "not administered" row, flag or outcome is stored for the refused attempt.
    expect(store.administrations).toHaveLength(0);
    expect(
      store.prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();

    const encounter = toClinicalEncounterDto(
      {
        id: '66666666-6666-4666-8666-666666666666',
        tenant_id: TENANT,
        student_id: LEARNER,
        organization_id: SCHOOL,
        version_no: 1,
        visit_date: new Date('2026-11-12T00:00:00Z'),
        visit_time: null,
        complaint: null,
        diagnosis: null,
        treatment: null,
        prescription: null,
        temperature: null,
        blood_pressure: null,
        weight: null,
        referred_to: null,
        return_to_class: null,
        notes: null,
        status: 'observation',
        created_at: null,
        updated_at: null,
      } as unknown as Parameters<typeof toClinicalEncounterDto>[0],
      ClinicalProjection.CLINICAL,
      {},
    );
    expect(encounter.clinical?.treatment).toBeNull();
    expect(encounter.clinical?.prescription).toBeNull();
    expect(JSON.stringify(encounter)).not.toMatch(
      /not[ _-]?treated|no[ _-]?treatment|"none"/i,
    );
  });

  it('FR-004 every read and the write are predicated on the tenant, and every query after the order load on the leaf school', async () => {
    await controller.record(ORDER_V2, dto(), req());
    const [anchor, ...orderRest] = store.orderWheres;
    // The anchor load is tenant-predicated; its school is then checked against the actor scope.
    expect(anchor).toMatchObject({ id: ORDER_V2, tenant_id: TENANT });
    expect(orderRest.length).toBeGreaterThan(0);
    for (const where of [...orderRest, ...store.administrationWheres]) {
      expect(where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }
    expect(store.administrationWheres).toHaveLength(2); // intent lookup + safe interval
    expect(policies.administrationPolicy).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, organizationId: SCHOOL }),
    );
    expect(store.administrations[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      learner_id: LEARNER,
      order_id: ORDER_V2,
      order_version_no: 2,
    });
  });

  it('BP-HEALTH-MEDICATION-ADMINISTER-001 refuses administration when the learner does not match the order', async () => {
    const { status, body } = await refusalOf(
      controller.record(ORDER_V2, dto({ learner_id: OTHER_LEARNER }), req()),
    );
    expect(status).toBe(422);
    expect(body.code).toBe(ErrorCode.CLINICAL_WRONG_LEARNER);
    expect(policies.administrationPolicy).not.toHaveBeenCalled();
    expect(store.administrations).toHaveLength(0);
  });

  it('BP-HEALTH-MEDICATION-ADMINISTER-001 FR-004: an administration is recorded once against the current order version; wrong learner, stale version, missing check and replay refuse', async () => {
    // wrong learner -> typed refusal, nothing written
    const wrong = await refusalOf(
      controller.record(ORDER_V2, dto({ learner_id: OTHER_LEARNER }), req()),
    );
    expect(wrong.body.code).toBe(ErrorCode.CLINICAL_WRONG_LEARNER);
    // superseded order version -> typed refusal
    const stale = await refusalOf(
      controller.record(ORDER_V1, dto({ order_version: 1 }), req()),
    );
    expect(stale.body.code).toBe(ErrorCode.CLINICAL_ORDER_VERSION_STALE);
    // missing required check -> typed refusal
    const missing = await refusalOf(
      controller.record(
        ORDER_V2,
        dto({ checks: [{ check_code: 'right-learner', passed: true }] }),
        req(),
      ),
    );
    expect(missing.body.code).toBe(ErrorCode.CLINICAL_CHECK_MISSING);
    // none of the refusals left a negative or positive administration fact
    expect(store.administrations).toHaveLength(0);

    // the one valid request records exactly one distinct event
    const first = await controller.record(ORDER_V2, dto(), req());
    expect(first).toEqual({
      id: 'admin-1',
      outcome: 'administered',
      replayed: false,
    });
    // duplicate replay collapses; a changed payload on the same key conflicts
    const replay = await controller.record(ORDER_V2, dto(), req());
    expect(replay).toMatchObject({ id: 'admin-1', replayed: true });
    await expect(
      controller.record(ORDER_V2, dto({ learner_id: OTHER_LEARNER }), req()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(store.administrations).toHaveLength(1);
    expect(store.administrations[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      learner_id: LEARNER,
      order_id: ORDER_V2,
      order_version_no: 2,
    });
    // the order itself is not an administration: it holds no administered state
    expect(store.orderWheres.every((w) => w.tenant_id === TENANT)).toBe(true);
  });
});
