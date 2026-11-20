import { ConflictException } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { ClinicVisitsService } from './clinic-visits.service';
import { ClinicVisitsController } from './clinic-visits.controller';
import { ClinicalBillingController } from '../clinical-billing/clinical-billing.controller';
import { ClinicalBillingService } from '../clinical-billing/clinical-billing.service';
import {
  CLINICAL_EFFECT_CARDINALITY_KEY,
  ZERO_OR_ONE,
  effectDigest,
} from '../clinical-effects/clinical-effect.contract';
import type { BillingDispatchPort } from '../clinical-billing/clinical-billing.ports';
import { CreateClinicalObligationDto } from '../clinical-billing/dto/clinical-billing.dto';
import type { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';
import type { PrismaService } from '../prisma/prisma.service';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const STUDENT = 'stu-a';
const VISIT = '44444444-4444-4444-8444-444444444444';
const ACTOR = '5f0c2a10-0000-4000-8000-0000000000b1';
const OTHER_ACTOR = '5f0c2a10-0000-4000-8000-0000000000b2';
const INTENT = '5f0c2a10-0000-4000-8000-0000000000a1';
const INTENT_2 = '5f0c2a10-0000-4000-8000-0000000000a2';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const row = (over: Record<string, unknown> = {}) => ({
  id: VISIT,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  student_id: STUDENT,
  visit_date: new Date('2026-06-04T00:00:00.000Z'),
  visit_time: new Date('1970-01-01T14:30:00.000Z'),
  complaint: 'x',
  status: 'observation',
  deleted_at: null,
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  ...over,
});

function makePrisma() {
  const prisma = {
    $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    clinic_visits: {
      create: jest.fn(async ({ data }: { data: object }) => row({ ...data })),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    clinic_visit_intents: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    clinical_consent_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({ id: 'p', version_no: 1 }),
    },
    clinic_visit_items: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn(),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: STUDENT, organization_id: SCHOOL }),
    },
  };
  return prisma;
}

const createDto = (over: Partial<CreateClinicVisitDto> = {}) =>
  ({
    intent_id: INTENT,
    student_id: STUDENT,
    complaint: 'Headache',
    visit_date: '2026-06-04',
    ...over,
  }) as CreateClinicVisitDto;

describe('INV-CONC-002 INV-CONC-008 INV-CONC-014 FR-011 clinical effect cardinality and intent binding', () => {
  it('INV-CONC-002 INV-CONC-008 INV-CONC-014 FR-011: mutating routes declare ZERO_OR_ONE, the digest binds operation, actor, school, intent and content, and an intent replayed by another actor is refused', async () => {
    for (const [controller, handlers] of [
      [ClinicVisitsController, ['create', 'update', 'remove']],
      [ClinicalBillingController, ['create']],
    ] as const) {
      for (const h of handlers) {
        const method = (controller.prototype as Record<string, object>)[h];
        expect(Reflect.getMetadata(METHOD_METADATA, method)).toBeDefined();
        expect(
          Reflect.getMetadata(CLINICAL_EFFECT_CARDINALITY_KEY, method),
        ).toBe(ZERO_OR_ONE);
      }
    }

    const binding = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      actorId: ACTOR,
      intentId: INTENT,
    };
    const base = effectDigest('op', binding, { a: 'x' });
    const variants = [
      effectDigest('op2', binding, { a: 'x' }),
      effectDigest('op', { ...binding, actorId: OTHER_ACTOR }, { a: 'x' }),
      effectDigest(
        'op',
        { ...binding, organizationId: 'school-b' },
        { a: 'x' },
      ),
      effectDigest('op', { ...binding, intentId: INTENT_2 }, { a: 'x' }),
      effectDigest('op', binding, { a: 'y' }),
    ];
    expect(new Set([base, ...variants]).size).toBe(6);

    const prisma = makePrisma();
    const service = new ClinicVisitsService(prisma as unknown as PrismaService);
    await service.create(TENANT, createDto(), ACTOR, SCOPE);
    const stored = prisma.clinic_visit_intents.create.mock.calls[0][0].data;
    expect(stored.effect_digest).toMatch(/^[0-9a-f]{64}$/);
    prisma.clinic_visits.create.mockClear();
    prisma.clinic_visit_intents.findFirst.mockResolvedValue(stored);
    prisma.clinic_visits.findFirst.mockResolvedValue(row());
    await expect(
      service.create(TENANT, createDto(), OTHER_ACTOR, SCOPE),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
  });

  it('INV-CONC-002 INV-CONC-008 INV-CONC-014 FR-011: an indeterminate billing dispatch is never repeated by the same intent and blocks any new intent until reconciled', async () => {
    const obligations = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'obl-1',
        obligation_state: 'open',
        ...data,
        amount: { toString: () => '1500.00' },
      })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: STUDENT, organization_id: SCHOOL }),
      },
      clinic_visits: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'visit-1', organization_id: SCHOOL }),
      },
      clinical_service_obligations: obligations,
    } as unknown as PrismaService;
    const dispatch: BillingDispatchPort = {
      dispatch: jest.fn().mockRejectedValue(new Error('timeout')),
    };
    const service = new ClinicalBillingService(
      prisma,
      { isApprovedItem: jest.fn().mockResolvedValue(true) },
      { payerHasAuthority: jest.fn().mockResolvedValue(true) },
      dispatch,
    );
    const dto = (intent: string) =>
      Object.assign(new CreateClinicalObligationDto(), {
        learner_id: STUDENT,
        encounter_id: 'visit-1',
        intent_id: intent,
        service_item_ref: 'svc-1',
        currency_code: 'XOF',
        amount: '1500.00',
        payer_ref: 'payer-1',
      });

    const first = await service.createObligation(
      TENANT,
      ACTOR,
      SCOPE,
      dto(INTENT),
    );
    expect(first.dispatch_state).toBe('indeterminate');
    expect(dispatch.dispatch).toHaveBeenCalledTimes(1);

    // Same intent replays the stored row: no second dispatch, no second row.
    obligations.findFirst.mockResolvedValueOnce({
      ...obligations.create.mock.calls[0][0].data,
      id: 'obl-1',
      obligation_state: 'open',
      dispatch_state: 'indeterminate',
      amount: { toString: () => '1500.00' },
    });
    const replay = await service.createObligation(
      TENANT,
      ACTOR,
      SCOPE,
      dto(INTENT),
    );
    expect(replay).toMatchObject({
      dispatch_state: 'indeterminate',
      replayed: true,
    });
    expect(dispatch.dispatch).toHaveBeenCalledTimes(1);

    // A different intent for the same item is refused while unreconciled.
    obligations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'obl-1' });
    await expect(
      service.createObligation(TENANT, ACTOR, SCOPE, dto(INTENT_2)),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(dispatch.dispatch).toHaveBeenCalledTimes(1);
    expect(obligations.create).toHaveBeenCalledTimes(1);
  });
});
