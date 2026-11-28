import { Test } from '@nestjs/testing';
import {
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { Prisma } from '@prisma/client';
import { ClinicVisitsService } from './clinic-visits.service';
import { ClinicVisitsController } from './clinic-visits.controller';
import {
  CLINICAL_EFFECT_CARDINALITY_KEY,
  ZERO_OR_ONE,
} from '../clinical-effects/clinical-effect.contract';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';
import type { UpdateClinicVisitDto } from './dto/update-clinic-visit.dto';

/**
 * FR-011 (INV-CONC-002, INV-CONC-008, INV-CONC-014): every legacy clinic-visit
 * write (create, update, delete) declares ZERO_OR_ONE and binds its intent id to
 * one effect digest. The ledger row is written in the same transaction as the
 * visit write. A replayed intent returns its own result; a reused intent for a
 * different write is refused; a missing actor writes nothing.
 */

const TENANT = 'tenant-1';
const SCHOOL_A = 'school-a';
const STUDENT_A = 'stu-a';
const VISIT = '44444444-4444-4444-8444-444444444444';
const OTHER_VISIT = '55555555-5555-4555-8555-555555555555';
const ACTOR = '5f0c2a10-0000-4000-8000-0000000000b1';
const INTENT = '5f0c2a10-0000-4000-8000-0000000000a2';
const SCOPE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };
const POLICY = '66666666-6666-4666-8666-666666666666';

const visitRow = (over: Record<string, unknown> = {}) => ({
  id: VISIT,
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  student_id: STUDENT_A,
  visit_date: new Date('2026-06-04T00:00:00.000Z'),
  visit_time: new Date('1970-01-01T14:30:00.000Z'),
  complaint: 'Headache',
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

const createDto = (over: Partial<CreateClinicVisitDto> = {}) =>
  ({
    intent_id: INTENT,
    student_id: STUDENT_A,
    complaint: 'Headache',
    visit_date: '2026-06-04',
    ...over,
  }) as CreateClinicVisitDto;

const updateDto = (over: Partial<UpdateClinicVisitDto> = {}) =>
  ({
    intent_id: INTENT,
    status: 'discharged',
    ...over,
  }) as UpdateClinicVisitDto;

function makePrisma() {
  const prisma = {
    clinic_visit_intents: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    clinical_consent_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({ id: POLICY, version_no: 1 }),
    },
    $transaction: jest.fn(),
    clinic_visits: {
      create: jest.fn(async ({ data }) => visitRow({ ...data })),
      findFirst: jest.fn().mockResolvedValue(visitRow()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      updateManyAndReturn: jest.fn(async () => [visitRow()]),
    },
    clinic_visit_items: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn().mockResolvedValue({}),
    },
    students: {
      findFirst: jest.fn(async ({ where }) =>
        where.id === STUDENT_A
          ? { id: STUDENT_A, organization_id: SCHOOL_A }
          : null,
      ),
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  // Transactions run their callback against the same mocked client.
  prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
    cb(prisma),
  );
  return prisma;
}

type FakePrisma = ReturnType<typeof makePrisma>;

/** The ledger row a write stored, to replay the same intent against. */
function storedLedger(prisma: FakePrisma, call = 0) {
  return prisma.clinic_visit_intents.create.mock.calls[call][0].data as {
    operation: string;
    effect_digest: string;
    intent_id: string;
    organization_id: string;
    visit_id: string;
  };
}

describe('FR-011 legacy clinic-visit intent binding', () => {
  let prisma: FakePrisma;
  let service: ClinicVisitsService;

  beforeEach(async () => {
    prisma = makePrisma();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ClinicVisitsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(ClinicVisitsService);
  });

  it('FR-011 every legacy clinic-visit mutating handler declares ZERO_OR_ONE', () => {
    for (const handler of ['create', 'update', 'remove'] as const) {
      const method = ClinicVisitsController.prototype[handler];
      expect(Reflect.getMetadata(METHOD_METADATA, method)).toBeDefined();
      expect(Reflect.getMetadata(CLINICAL_EFFECT_CARDINALITY_KEY, method)).toBe(
        ZERO_OR_ONE,
      );
    }
  });

  it('FR-011 create writes the visit and its intent ledger row in one transaction', async () => {
    await service.create(TENANT, createDto(), ACTOR, SCOPE_A);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const ledger = storedLedger(prisma);
    expect(ledger).toMatchObject({
      operation: 'create',
      intent_id: INTENT,
      organization_id: SCHOOL_A,
      visit_id: VISIT,
    });
    expect(ledger.effect_digest).toMatch(/^[0-9a-f]{64}$/);
  });

  it('FR-011 a replayed create intent returns the visit it created and writes nothing', async () => {
    await service.create(TENANT, createDto(), ACTOR, SCOPE_A);
    const ledger = storedLedger(prisma);
    prisma.clinic_visits.create.mockClear();
    prisma.clinic_visit_intents.create.mockClear();
    prisma.clinic_visit_intents.findFirst.mockResolvedValue(ledger);

    const res = await service.create(TENANT, createDto(), ACTOR, SCOPE_A);

    expect(res).toMatchObject({ id: VISIT });
    expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
    expect(prisma.clinic_visit_intents.create).not.toHaveBeenCalled();
  });

  it('FR-011 a reused create intent for different content is refused and writes nothing', async () => {
    prisma.clinic_visit_intents.findFirst.mockResolvedValue({
      operation: 'create',
      visit_id: OTHER_VISIT,
      effect_digest: '0'.repeat(64),
    });
    await expect(
      service.create(TENANT, createDto({ complaint: 'Fever' }), ACTOR, SCOPE_A),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
    expect(prisma.clinic_visit_intents.create).not.toHaveBeenCalled();
  });

  it('FR-011 a create with no authenticated actor is refused before any write', async () => {
    await expect(
      service.create(TENANT, createDto(), undefined, SCOPE_A),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.clinic_visit_intents.findFirst).not.toHaveBeenCalled();
    expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
  });

  it('FR-011 a lost race on the tenant+intent key is refused as a conflict, never a 500', async () => {
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('P2002', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.create(TENANT, createDto(), ACTOR, SCOPE_A),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-011 update writes its intent ledger row in the same transaction as the visit', async () => {
    await service.update(TENANT, VISIT, updateDto(), SCOPE_A, ACTOR);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(storedLedger(prisma)).toMatchObject({
      operation: 'update',
      intent_id: INTENT,
      visit_id: VISIT,
    });
  });

  it('FR-011 a replayed update intent returns the visit without a second write', async () => {
    await service.update(TENANT, VISIT, updateDto(), SCOPE_A, ACTOR);
    const ledger = storedLedger(prisma);
    prisma.clinic_visits.updateManyAndReturn.mockClear();
    prisma.clinic_visit_intents.findFirst.mockResolvedValue(ledger);
    const res = await service.update(
      TENANT,
      VISIT,
      updateDto(),
      SCOPE_A,
      ACTOR,
    );
    expect(res).toMatchObject({ id: VISIT });
    expect(prisma.clinic_visits.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it('FR-011 an update with no authenticated actor is refused before any write', async () => {
    await expect(
      service.update(TENANT, VISIT, updateDto(), SCOPE_A, undefined),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.clinic_visits.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it('FR-011 a delete soft-deletes the visit and writes its ledger row in one transaction', async () => {
    await service.remove(TENANT, VISIT, INTENT, SCOPE_A, ACTOR);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.clinic_visits.updateMany).toHaveBeenCalledWith({
      where: {
        id: VISIT,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        deleted_at: null,
        restricted_at: null,
      },
      data: { deleted_at: expect.any(Date) },
    });
    expect(storedLedger(prisma)).toMatchObject({
      operation: 'delete',
      intent_id: INTENT,
      visit_id: VISIT,
    });
  });

  it('FR-011 a replayed delete confirms the committed delete without a second write', async () => {
    await service.remove(TENANT, VISIT, INTENT, SCOPE_A, ACTOR);
    const ledger = storedLedger(prisma);
    prisma.clinic_visits.updateMany.mockClear();
    prisma.clinic_visit_intents.findFirst.mockResolvedValue(ledger);
    prisma.clinic_visits.findFirst.mockResolvedValue(null); // already deleted

    await expect(
      service.remove(TENANT, VISIT, INTENT, SCOPE_A, ACTOR),
    ).resolves.toEqual({ success: true });
    expect(prisma.clinic_visits.updateMany).not.toHaveBeenCalled();
  });

  it('FR-011 a delete intent replayed against another visit is refused', async () => {
    prisma.clinic_visit_intents.findFirst.mockResolvedValue({
      operation: 'delete',
      visit_id: OTHER_VISIT,
      organization_id: SCHOOL_A,
      effect_digest: '0'.repeat(64),
    });
    await expect(
      service.remove(TENANT, VISIT, INTENT, SCOPE_A, ACTOR),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinic_visits.updateMany).not.toHaveBeenCalled();
  });

  it('FR-011 a delete of a visit outside the tenant answers not-found and writes nothing', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(null);
    await expect(
      service.remove(TENANT, VISIT, INTENT, SCOPE_A, ACTOR),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.clinic_visit_intents.create).not.toHaveBeenCalled();
  });
});
