import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  GoneException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { validateSync } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { LibraryAllocationReservationsService } from './library-allocation-reservations.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CancelAllocationDto,
  LibraryReservationPolicyPublishDto,
  ReserveAllocationDto,
} from './dto/library-allocation-reservation.dto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

const TENANT = 'tenant-us234';
const SCHOOL = 'org-us234-s1';
const OTHER_SCHOOL = 'org-us234-s2';
const ACTOR = 'librarian-us234';
const COPY = 'copy-us234';
const LICENCE = 'licence-us234';
const STUDENT_A = 'student-us234-a';
const STUDENT_B = 'student-us234-b';
const RESERVE_A_INTENT = '4b000000-0000-4000-8000-000000000001';
const RESERVE_B_INTENT = '4b000000-0000-4000-8000-000000000002';
const RESERVE_C_INTENT = '4b000000-0000-4000-8000-000000000003';
const CANCEL_A_INTENT = '4b000000-0000-4000-8000-000000000004';
const CANCEL_B_INTENT = '4b000000-0000-4000-8000-000000000005';
const POLICY_A_INTENT = '4b000000-0000-4000-8000-000000000006';
const POLICY_B_INTENT = '4b000000-0000-4000-8000-000000000007';
const HOLD_HOURS = 72;

type Row = Record<string, unknown>;

/** Mirrors the Prisma where operators these reservation paths use. */
function matches(row: Row, where: Record<string, unknown> = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    const cell = row[key] ?? null;
    if (want instanceof Date) {
      return cell instanceof Date && cell.getTime() === want.getTime();
    }
    if (want && typeof want === 'object') {
      const op = want as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(cell);
      if ('lte' in op) {
        return (cell as Date).getTime() <= (op.lte as Date).getTime();
      }
    }
    return cell === want;
  });
}

function table(rows: Row[], onCreate: (row: Row) => void = () => undefined) {
  return {
    rows,
    findFirst: jest.fn(async ({ where }: { where?: Row }) => {
      const hit = rows.find((r) => matches(r, where));
      return hit ? { ...hit } : null;
    }),
    count: jest.fn(
      async ({ where }: { where?: Row }) =>
        rows.filter((r) => matches(r, where)).length,
    ),
    create: jest.fn(async ({ data }: { data: Row }) => {
      const row: Row = {
        id: randomUUID(),
        status: 'available',
        created_at: new Date(),
        updated_at: new Date(),
        ...data,
      };
      onCreate(row);
      rows.push(row);
      return { ...row };
    }),
    updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
      const hit = rows.filter((r) => matches(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    }),
  };
}

/**
 * Fake of the Prisma calls the allocation path makes. The partial unique index
 * on active copy reservations is modelled: a second active row for one copy
 * raises P2002, exactly as the migration does.
 */
function buildDb(withPolicy = true) {
  const copies: Row[] = [
    {
      id: COPY,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      title_id: 'title-us234',
      copy_identifier: 'CP-234-1',
      condition: 'good',
      status: 'available',
      custody_version: 3,
      retired_at: null,
    },
  ];
  const licences: Row[] = [
    {
      id: LICENCE,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      entitlement_ref: 'ent-us234',
      concurrency_limit: 1,
      expires_at: new Date(Date.now() + 365 * 86_400_000),
      version: 1,
    },
  ];
  const students: Row[] = [
    {
      id: STUDENT_A,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    },
    {
      id: STUDENT_B,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    },
  ];
  const policies: Row[] = withPolicy
    ? [
        {
          id: 'policy-us234-v1',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          version: 1,
          hold_hours: HOLD_HOURS,
        },
      ]
    : [];
  const policyTable = table(policies);
  // The policy read orders by version descending; the generic fake does not.
  policyTable.findFirst.mockImplementation(
    async ({ where }: { where?: Row }) => {
      const hit = policies
        .filter((r) => matches(r, where))
        .sort((a, b) => Number(b.version) - Number(a.version))[0];
      return hit ? { ...hit } : null;
    },
  );
  const borrowings: Row[] = [];
  const seats: Row[] = [];
  const custody: Row[] = [];
  const audits: Row[] = [];
  const reservations = table([], (row) => {
    const clash = reservations.rows.find(
      (r) =>
        r.copy_id === row.copy_id &&
        r.status === 'active' &&
        row.copy_id !== null &&
        row.status === 'active',
    );
    if (clash) {
      throw new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed on the fields: (`copy_id`)',
        { code: 'P2002', clientVersion: '5.0.0' },
      );
    }
  });
  const conflicts: Row[] = [];
  const conflictTable = table(conflicts);
  const copyTable = table(copies);
  const borrowingTable = table(borrowings);
  const borrowerTable = (rows: Row[]) => table(rows);
  const db = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'librarian', organization_id: null }]),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    library_copies: copyTable,
    library_licences: table(licences),
    library_licence_seats: table(seats),
    library_borrowings: borrowingTable,
    library_reservations: reservations,
    library_reservation_policy_versions: policyTable,
    library_copy_custody: table(custody),
    library_intents: table([]),
    library_intent_conflicts: conflictTable,
    students: borrowerTable(students),
    staff: borrowerTable([]),
    audit_logs: table(audits),
    $queryRaw: jest.fn(async () => [{ id: 'locked' }]),
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(db)),
  };
  return {
    db,
    copies,
    licences,
    borrowings,
    seats,
    custody,
    reservations,
    policies,
    audits,
    conflicts,
  };
}

function reserveDto(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    resource_kind: 'copy',
    resource_id: COPY,
    borrower_id: STUDENT_A,
    borrower_type: 'student',
    intent_id: RESERVE_A_INTENT,
    ...overrides,
  } as ReserveAllocationDto;
}

describe('US-23.4 reserve a copy or licence allocation without a handover (BP-LIBRARY-RESERVE-001)', () => {
  let service: LibraryAllocationReservationsService;
  let fake: ReturnType<typeof buildDb>;

  async function build(withPolicy = true) {
    fake = buildDb(withPolicy);
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryAllocationReservationsService,
        { provide: PrismaService, useValue: fake.db },
      ],
    }).compile();
    service = moduleRef.get(LibraryAllocationReservationsService);
  }

  beforeEach(() => build());

  it('US-23.4 the last copy takes one active reservation; the second claim is refused with 409', async () => {
    const first = await service.reserve(reserveDto(), TENANT, ACTOR);
    expect(first).toMatchObject({ copy_id: COPY, status: 'active' });

    await expect(
      service.reserve(
        reserveDto({ borrower_id: STUDENT_B, intent_id: RESERVE_B_INTENT }),
        TENANT,
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      fake.reservations.rows.filter((r) => r.copy_id === COPY),
    ).toHaveLength(1);
  });

  it('US-23.4 a reservation is not a loan: copy custody and borrowings are untouched', async () => {
    await service.reserve(reserveDto(), TENANT, ACTOR);

    expect(fake.copies[0]).toMatchObject({
      status: 'available',
      custody_version: 3,
    });
    expect(fake.db.library_borrowings.create).not.toHaveBeenCalled();
    expect(fake.db.library_copy_custody.create).not.toHaveBeenCalled();
    expect(fake.db.library_licence_seats.count).not.toHaveBeenCalled();
  });

  it('US-23.4 a copy that is on loan cannot be reserved and no row is written', async () => {
    fake.borrowings.push({
      id: 'loan-us234',
      tenant_id: TENANT,
      copy_id: COPY,
      returned_date: null,
    });

    await expect(
      service.reserve(reserveDto(), TENANT, ACTOR),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(fake.reservations.rows).toHaveLength(0);
  });

  it('US-23.4 a retired copy cannot be reserved', async () => {
    fake.copies[0].retired_at = new Date();

    await expect(
      service.reserve(reserveDto(), TENANT, ACTOR),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(fake.reservations.rows).toHaveLength(0);
  });

  it('US-23.4 a licence reservation is capped by concurrency: a seat and a reservation together fill the one seat', async () => {
    const licenceDto = reserveDto({
      resource_kind: 'licence',
      resource_id: LICENCE,
    });
    const held = await service.reserve(licenceDto, TENANT, ACTOR);
    expect(held).toMatchObject({ licence_id: LICENCE, status: 'active' });

    await expect(
      service.reserve(
        { ...licenceDto, borrower_id: STUDENT_B, intent_id: RESERVE_B_INTENT },
        TENANT,
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    fake.reservations.rows.length = 0;
    fake.seats.push({
      id: 'seat-us234',
      tenant_id: TENANT,
      licence_id: LICENCE,
      released_at: null,
    });
    await expect(
      service.reserve(
        { ...licenceDto, intent_id: RESERVE_C_INTENT },
        TENANT,
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('US-23.4 an expired licence refuses a new reservation with 410', async () => {
    fake.licences[0].expires_at = new Date(Date.now() - 1000);

    await expect(
      service.reserve(
        reserveDto({ resource_kind: 'licence', resource_id: LICENCE }),
        TENANT,
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(GoneException);
  });

  it('US-23.4 cancel releases the copy once: a replay of the same intent changes nothing and a new cancel finds nothing to release', async () => {
    const held = await service.reserve(reserveDto(), TENANT, ACTOR);

    const cancelled = await service.cancel(
      held.id,
      { intent_id: CANCEL_A_INTENT } as CancelAllocationDto,
      TENANT,
      ACTOR,
    );
    expect(cancelled).toMatchObject({ status: 'cancelled' });

    const replay = await service.cancel(
      held.id,
      { intent_id: CANCEL_A_INTENT } as CancelAllocationDto,
      TENANT,
      ACTOR,
    );
    expect(replay).toMatchObject({ id: held.id, status: 'cancelled' });
    const cancelWrites = fake.reservations.updateMany.mock.calls.filter(
      ([arg]) => (arg as { data: Row }).data.status === 'cancelled',
    );
    expect(cancelWrites).toHaveLength(1);

    // Capacity was released once: the copy takes a fresh reservation.
    const next = await service.reserve(
      reserveDto({ borrower_id: STUDENT_B, intent_id: RESERVE_B_INTENT }),
      TENANT,
      ACTOR,
    );
    expect(next).toMatchObject({ status: 'active' });

    // A different cancel on the released reservation is refused and cannot
    // release the newer holder.
    await expect(
      service.cancel(
        held.id,
        { intent_id: CANCEL_B_INTENT } as CancelAllocationDto,
        TENANT,
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(fake.reservations.rows.find((r) => r.id === next.id)).toMatchObject({
      status: 'active',
    });
  });

  it('US-23.4 an expired reservation releases its copy once, on the next claim', async () => {
    const stale = await service.reserve(reserveDto(), TENANT, ACTOR);
    const row = fake.reservations.rows.find((r) => r.id === stale.id);
    if (!row) throw new Error('fixture row missing');
    row.expiry_date = new Date(Date.now() - 60_000);

    const next = await service.reserve(
      reserveDto({ borrower_id: STUDENT_B, intent_id: RESERVE_B_INTENT }),
      TENANT,
      ACTOR,
    );
    expect(next).toMatchObject({ status: 'active' });
    expect(row.status).toBe('expired');

    // The expired row is not cancellable as active: its release already happened.
    await expect(
      service.cancel(
        stale.id,
        { intent_id: CANCEL_A_INTENT } as CancelAllocationDto,
        TENANT,
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('US-23.4 a replayed reserve intent returns the same reservation; the same intent with another body is refused', async () => {
    // The expiry is derived from the policy, so a retry resends the same body.
    const body = reserveDto();
    const first = await service.reserve(body, TENANT, ACTOR);
    const replay = await service.reserve(body, TENANT, ACTOR);
    expect(replay.id).toBe(first.id);
    expect(fake.reservations.rows).toHaveLength(1);

    await expect(
      service.reserve(reserveDto({ borrower_id: STUDENT_B }), TENANT, ACTOR),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('US-23.4 a copy in another school reads as absent (404)', async () => {
    fake.db.user_roles.findMany.mockResolvedValue([
      { role: 'librarian', organization_id: OTHER_SCHOOL },
    ]);

    await expect(
      service.reserve(reserveDto(), TENANT, ACTOR),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(fake.reservations.rows).toHaveLength(0);
  });

  it('US-23.4 LB-07 the expiry is the published policy hold from now and the policy version is recorded', async () => {
    const before = Date.now();
    const held = await service.reserve(reserveDto(), TENANT, ACTOR);
    const after = Date.now();

    const expiry = (held.expiry_date as Date).getTime();
    expect(expiry).toBeGreaterThanOrEqual(before + HOLD_HOURS * 3_600_000);
    expect(expiry).toBeLessThanOrEqual(after + HOLD_HOURS * 3_600_000);
    expect(held).toMatchObject({ policy_version_id: 'policy-us234-v1' });
  });

  it('US-23.4 LB-07 with no published reservation policy the reservation refuses with a typed code and writes nothing', async () => {
    await build(false);

    const failure = await service
      .reserve(reserveDto(), TENANT, ACTOR)
      .catch((err: unknown) => err);
    expect(failure).toBeInstanceOf(DomainException);
    expect(failure).toMatchObject({
      code: ErrorCode.LIBRARY_RESERVATION_POLICY_NOT_PUBLISHED,
    });
    expect((failure as DomainException).getStatus()).toBe(422);
    expect(fake.reservations.rows).toHaveLength(0);
  });

  it('US-23.4 LB-07 the newest published version governs the next reservation', async () => {
    await service.publishPolicy(
      {
        organization_id: SCHOOL,
        hold_hours: 24,
        intent_id: POLICY_A_INTENT,
      } as LibraryReservationPolicyPublishDto,
      TENANT,
      ACTOR,
    );
    expect(fake.policies.map((p) => p.version)).toEqual([1, 2]);

    const held = await service.reserve(reserveDto(), TENANT, ACTOR);
    const expiry = (held.expiry_date as Date).getTime();
    expect(expiry).toBeLessThan(Date.now() + 25 * 3_600_000);
    expect(held.policy_version_id).toBe(fake.policies[1].id);
  });

  it('US-23.4 LB-07 publishing a reservation policy writes its audit fact and replays by intent; another body on the same intent is refused', async () => {
    const body = {
      organization_id: SCHOOL,
      hold_hours: 48,
      intent_id: POLICY_B_INTENT,
    } as LibraryReservationPolicyPublishDto;
    const first = await service.publishPolicy(body, TENANT, ACTOR);
    const replay = await service.publishPolicy(body, TENANT, ACTOR);

    expect(replay.id).toBe(first.id);
    expect(fake.policies).toHaveLength(2);
    expect(fake.audits).toHaveLength(1);
    expect(fake.audits[0]).toMatchObject({
      tenant_id: TENANT,
      resource_type: 'LibraryReservationPolicy',
    });
    await expect(
      service.publishPolicy({ ...body, hold_hours: 49 }, TENANT, ACTOR),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('US-23.4 LB-07 a policy for a school outside the actor scope is refused and writes nothing', async () => {
    fake.db.user_roles.findMany.mockResolvedValue([
      { role: 'librarian', organization_id: OTHER_SCHOOL },
    ]);

    await expect(
      service.publishPolicy(
        {
          organization_id: SCHOOL,
          hold_hours: 24,
          intent_id: POLICY_A_INTENT,
        } as LibraryReservationPolicyPublishDto,
        TENANT,
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fake.policies).toHaveLength(1);
  });

  it('US-23.4 LB-07 a caller-supplied expiry is refused by the request whitelist', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    await expect(
      pipe.transform(
        { ...reserveDto(), expires_at: '2030-01-01T00:00:00Z' },
        { type: 'body', metatype: ReserveAllocationDto },
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('US-23.4 the request DTOs admit only a copy or licence kind and a bounded hold', () => {
    const bad = plainToInstance(ReserveAllocationDto, {
      ...reserveDto(),
      resource_kind: 'book',
    });
    expect(validateSync(bad).map((e) => e.property)).toEqual(
      expect.arrayContaining(['resource_kind']),
    );
    const policy = plainToInstance(LibraryReservationPolicyPublishDto, {
      organization_id: SCHOOL,
      hold_hours: 0,
      intent_id: POLICY_A_INTENT,
    });
    expect(validateSync(policy).map((e) => e.property)).toEqual(
      expect.arrayContaining(['organization_id', 'hold_hours']),
    );
  });

  it('FR-013 the loser of the last-copy race is stored as CONFLICTED with its reason and creates nothing else', async () => {
    await service.reserve(reserveDto(), TENANT, ACTOR);
    const loser = reserveDto({
      borrower_id: STUDENT_B,
      intent_id: RESERVE_B_INTENT,
    });

    await expect(service.reserve(loser, TENANT, ACTOR)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(fake.conflicts).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        operation: 'allocation.reserve',
        intent_id: RESERVE_B_INTENT,
        resource_id: COPY,
        reason: 'copy_reserved',
      }),
    ]);
    expect(fake.reservations.rows).toHaveLength(1);
    expect(fake.borrowings).toHaveLength(0);
  });

  it('FR-013 a retry of the conflicted reserve intent is not re-run after the winner cancels', async () => {
    const held = await service.reserve(reserveDto(), TENANT, ACTOR);
    const loser = reserveDto({
      borrower_id: STUDENT_B,
      intent_id: RESERVE_B_INTENT,
    });
    await expect(service.reserve(loser, TENANT, ACTOR)).rejects.toBeInstanceOf(
      ConflictException,
    );
    await service.cancel(
      held.id,
      { intent_id: CANCEL_A_INTENT } as CancelAllocationDto,
      TENANT,
      ACTOR,
    );

    await expect(service.reserve(loser, TENANT, ACTOR)).rejects.toMatchObject({
      message: 'Intent was already resolved as a conflict',
    });
    expect(
      fake.reservations.rows.filter((r) => r.status === 'active'),
    ).toHaveLength(0);
    expect(fake.conflicts).toHaveLength(1);
  });

  it('FR-013 a licence whose capacity is taken stores the losing intent as licence_capacity', async () => {
    const licenceDto = reserveDto({
      resource_kind: 'licence',
      resource_id: LICENCE,
    });
    await service.reserve(licenceDto, TENANT, ACTOR);

    await expect(
      service.reserve(
        { ...licenceDto, borrower_id: STUDENT_B, intent_id: RESERVE_B_INTENT },
        TENANT,
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(fake.conflicts).toEqual([
      expect.objectContaining({
        resource_id: LICENCE,
        reason: 'licence_capacity',
      }),
    ]);
  });
});
