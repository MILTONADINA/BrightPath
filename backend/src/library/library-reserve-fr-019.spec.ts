import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { LibraryAllocationReservationsService } from './library-allocation-reservations.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CancelAllocationDto,
  ReserveAllocationDto,
} from './dto/library-allocation-reservation.dto';

/**
 * FR-019 (features/feature-23-library.md): a reservation claims exactly one
 * copy or one licence seat under capacity protection; a replayed cancel or an
 * expiry releases that capacity exactly once; a reservation is never a loan or
 * a handover. Fixtures mirror library-reservations-us-23-4.spec.ts (not
 * exported there).
 */

const TENANT = 'tenant-fr019';
const SCHOOL = 'org-fr019-s1';
const ACTOR = 'librarian-fr019';
const COPY = 'copy-fr019';
const LICENCE = 'licence-fr019';
const STUDENT_A = 'student-fr019-a';
const STUDENT_B = 'student-fr019-b';
const RESERVE_A_INTENT = '4b000000-0000-4000-8000-000000000001';
const RESERVE_B_INTENT = '4b000000-0000-4000-8000-000000000002';
const RESERVE_C_INTENT = '4b000000-0000-4000-8000-000000000003';
const CANCEL_A_INTENT = '4b000000-0000-4000-8000-000000000004';
const CANCEL_B_INTENT = '4b000000-0000-4000-8000-000000000005';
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
      title_id: 'title-fr019',
      copy_identifier: 'CP-019-1',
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
      entitlement_ref: 'ent-fr019',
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
          id: 'policy-fr019-v1',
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

/** Status transitions that actually changed a row (a guarded no-op is not a release). */
async function releases(
  fake: ReturnType<typeof buildDb>,
  status: string,
): Promise<number> {
  const mock = fake.reservations.updateMany.mock;
  const outcomes = (await Promise.all(
    mock.results.map((r) => r.value as Promise<{ count: number }>),
  )) as Array<{ count: number }>;
  return mock.calls.filter(
    ([arg], i) =>
      (arg as { data: Row }).data.status === status && outcomes[i]?.count > 0,
  ).length;
}

describe('FR-019 reservations claim one allocation, release it once and never hand over', () => {
  let service: LibraryAllocationReservationsService;
  let fake: ReturnType<typeof buildDb>;

  beforeEach(async () => {
    fake = buildDb();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryAllocationReservationsService,
        { provide: PrismaService, useValue: fake.db },
      ],
    }).compile();
    service = moduleRef.get(LibraryAllocationReservationsService);
  });

  it('FR-019 one copy takes one active reservation; a second claim is refused and writes nothing', async () => {
    const held = await service.reserve(reserveDto(), TENANT, ACTOR);
    expect(held).toMatchObject({
      copy_id: COPY,
      licence_id: null,
      status: 'active',
    });

    await expect(
      service.reserve(
        reserveDto({ borrower_id: STUDENT_B, intent_id: RESERVE_B_INTENT }),
        TENANT,
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      fake.reservations.rows.filter((r) => r.status === 'active'),
    ).toHaveLength(1);
  });

  it('FR-019 one licence seat is claimed under its concurrency limit, counting held seats', async () => {
    const licenceDto = reserveDto({
      resource_kind: 'licence',
      resource_id: LICENCE,
    });
    const held = await service.reserve(licenceDto, TENANT, ACTOR);
    expect(held).toMatchObject({
      licence_id: LICENCE,
      copy_id: null,
      status: 'active',
    });

    await expect(
      service.reserve(
        { ...licenceDto, borrower_id: STUDENT_B, intent_id: RESERVE_B_INTENT },
        TENANT,
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    fake.reservations.rows.length = 0;
    fake.seats.push({
      id: 'seat-fr019',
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
    expect(fake.reservations.rows).toHaveLength(0);
  });

  it('FR-019 a replayed cancel releases capacity once and cannot release a newer holder', async () => {
    const held = await service.reserve(reserveDto(), TENANT, ACTOR);
    const cancel = { intent_id: CANCEL_A_INTENT } as CancelAllocationDto;

    await service.cancel(held.id, cancel, TENANT, ACTOR);
    const replay = await service.cancel(held.id, cancel, TENANT, ACTOR);
    expect(replay).toMatchObject({ id: held.id, status: 'cancelled' });
    expect(await releases(fake, 'cancelled')).toBe(1);

    const next = await service.reserve(
      reserveDto({ borrower_id: STUDENT_B, intent_id: RESERVE_B_INTENT }),
      TENANT,
      ACTOR,
    );
    expect(next).toMatchObject({ status: 'active' });

    await expect(
      service.cancel(held.id, cancel, TENANT, ACTOR),
    ).resolves.toMatchObject({ id: held.id, status: 'cancelled' });
    await expect(
      service.cancel(
        held.id,
        { intent_id: CANCEL_B_INTENT } as CancelAllocationDto,
        TENANT,
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(await releases(fake, 'cancelled')).toBe(1);
    expect(fake.reservations.rows.find((r) => r.id === next.id)).toMatchObject({
      status: 'active',
    });
  });

  it('FR-019 an expired reservation releases its capacity once, and the next holder keeps it', async () => {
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

    await expect(
      service.reserve(
        reserveDto({ intent_id: RESERVE_C_INTENT }),
        TENANT,
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    // A later sweep may run, but it matches no active row: nothing is released twice.
    expect(fake.reservations.rows.map((r) => r.status).sort()).toEqual([
      'active',
      'expired',
    ]);
    expect(fake.reservations.rows.find((r) => r.id === next.id)).toMatchObject({
      status: 'active',
    });
  });

  it('FR-019 reserving and cancelling never create a loan, a custody change or a seat', async () => {
    const held = await service.reserve(reserveDto(), TENANT, ACTOR);
    await service.cancel(
      held.id,
      { intent_id: CANCEL_A_INTENT } as CancelAllocationDto,
      TENANT,
      ACTOR,
    );
    await service.reserve(
      reserveDto({
        resource_kind: 'licence',
        resource_id: LICENCE,
        intent_id: RESERVE_B_INTENT,
      }),
      TENANT,
      ACTOR,
    );

    expect(fake.copies[0]).toMatchObject({
      status: 'available',
      custody_version: 3,
    });
    expect(fake.db.library_borrowings.create).not.toHaveBeenCalled();
    expect(fake.db.library_copy_custody.create).not.toHaveBeenCalled();
    expect(fake.db.library_licence_seats.create).not.toHaveBeenCalled();
    expect(fake.borrowings).toHaveLength(0);
    expect(fake.seats).toHaveLength(0);
  });

  it('FR-019 the reservation service exposes no loan or handover operation', () => {
    const methods = Object.getOwnPropertyNames(
      LibraryAllocationReservationsService.prototype,
    );
    expect(
      methods.filter((name) =>
        /loan|borrow|handover|checkout|issue/i.test(name),
      ),
    ).toEqual([]);
  });

  it('BP-LIBRARY-RESERVE-001 FR-019 two devices reserving the last copy together get one reservation, a replayed cancel releases it once, and no loan or handover is recorded', async () => {
    const settled = await Promise.allSettled([
      service.reserve(reserveDto(), TENANT, ACTOR),
      service.reserve(
        reserveDto({ borrower_id: STUDENT_B, intent_id: RESERVE_B_INTENT }),
        TENANT,
        ACTOR,
      ),
    ]);
    const won = settled.filter((r) => r.status === 'fulfilled');
    const lost = settled.filter((r) => r.status === 'rejected');
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect((lost[0] as PromiseRejectedResult).reason).toBeInstanceOf(
      ConflictException,
    );
    expect(
      fake.reservations.rows.filter((r) => r.status === 'active'),
    ).toHaveLength(1);

    const held = (won[0] as PromiseFulfilledResult<{ id: string }>).value;
    const cancel = { intent_id: CANCEL_A_INTENT } as CancelAllocationDto;
    await service.cancel(held.id, cancel, TENANT, ACTOR);
    await service.cancel(held.id, cancel, TENANT, ACTOR);
    expect(await releases(fake, 'cancelled')).toBe(1);
    expect(
      fake.reservations.rows.filter((r) => r.status === 'active'),
    ).toHaveLength(0);

    expect(fake.borrowings).toHaveLength(0);
    expect(fake.db.library_borrowings.create).not.toHaveBeenCalled();
    expect(fake.db.library_copy_custody.create).not.toHaveBeenCalled();
    expect(fake.copies[0]).toMatchObject({
      status: 'available',
      custody_version: 3,
    });
  });
});
