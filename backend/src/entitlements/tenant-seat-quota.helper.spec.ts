import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { createStaffDatabaseRows } from '../staff/staff-core-create.helper';
import { StudentsMutationsService } from '../students/students-mutations.service';
import { StudentSeatReservation } from '../students/student-seat-reservation.helper';
import { QuotaReservationService } from '../tenancy-lifecycle/quota-reservation.service';
import { QuotaCounterKey, type SeatQuotaKey } from './quota-counter-key';
import { assertTenantSeatAvailable } from './tenant-seat-quota.helper';

function sqlText(query: unknown): string {
  return ((query as Prisma.Sql).strings ?? []).join(' ').replace(/\s+/g, ' ');
}

describe('tenant seat quota enforcement', () => {
  /**
   * Feature 36 FR-002: units still held by a quota reservation awaiting outcome
   * proof count against the cap alongside live rows (quota_reservations sum).
   */
  function heldReservations(units: number | null, created: unknown[] = []) {
    return {
      aggregate: jest.fn().mockResolvedValue({ _sum: { units } }),
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn(async (args: { data: unknown }) => {
        created.push(args.data);
        return { id: 'reservation-seat-tag', ...(args.data as object) };
      }),
    };
  }

  function concurrencyHarness(
    key: SeatQuotaKey,
    limit: number,
    initial: number,
    held: number | null = null,
  ) {
    let current = initial;
    let lockTail = Promise.resolve();
    const prisma = {
      $transaction: jest.fn(async (work: (tx: any) => Promise<string>) => {
        let release: (() => void) | undefined;
        const count = jest.fn(async () => {
          const snapshot = current;
          await Promise.resolve();
          return snapshot;
        });
        const create = jest.fn(async () => {
          current += 1;
          return { id: `seat-${current}-tag` };
        });
        const tx = {
          $queryRaw: jest.fn(async (query: Prisma.Sql) => {
            if (sqlText(query).includes('FOR UPDATE')) {
              const predecessor = lockTail;
              lockTail = new Promise<void>((resolve) => {
                release = resolve;
              });
              await predecessor;
            }
            return [{ max_students: limit, max_staff: limit }];
          }),
          students: { count, create },
          staff: { count, create },
          quota_reservations: heldReservations(held),
        };
        try {
          return await work(tx);
        } finally {
          release?.();
        }
      }),
    };
    const createSeat = () =>
      prisma.$transaction(async (tx) => {
        await assertTenantSeatAvailable(tx, 'tenant-seat-tag', key);
        const model =
          key === QuotaCounterKey.MAX_STUDENTS ? tx.students : tx.staff;
        return (await model.create({ data: {} })).id;
      });
    return { createSeat, current: () => current };
  }

  it.each([QuotaCounterKey.MAX_STUDENTS, QuotaCounterKey.MAX_STAFF] as const)(
    'serializes concurrent last-seat creates for %s',
    async (key) => {
      const harness = concurrencyHarness(key, 2, 1);
      const outcomes = await Promise.allSettled([
        harness.createSeat(),
        harness.createSeat(),
      ]);

      expect(outcomes).toHaveLength(2);
      expect(
        outcomes.filter((result) => result.status === 'fulfilled'),
      ).toHaveLength(1);
      const rejected = outcomes.filter(
        (result): result is PromiseRejectedResult =>
          result.status === 'rejected',
      );
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason).toMatchObject({
        code:
          key === QuotaCounterKey.MAX_STUDENTS
            ? ErrorCode.QUOTA_STUDENTS_LIMIT
            : ErrorCode.QUOTA_STAFF_LIMIT,
      });
      expect(harness.current()).toBe(2);
    },
  );

  it.each([QuotaCounterKey.MAX_STUDENTS, QuotaCounterKey.MAX_STAFF] as const)(
    'preserves a legitimate create below the %s cap',
    async (key) => {
      const harness = concurrencyHarness(key, 3, 1);
      await expect(harness.createSeat()).resolves.toBe('seat-2-tag');
      expect(harness.current()).toBe(2);
    },
  );

  it.each([QuotaCounterKey.MAX_STUDENTS, QuotaCounterKey.MAX_STAFF] as const)(
    'counts seats still held by a reservation against the %s cap',
    async (key) => {
      const harness = concurrencyHarness(key, 3, 1, 2);
      await expect(harness.createSeat()).rejects.toMatchObject({
        code:
          key === QuotaCounterKey.MAX_STUDENTS
            ? ErrorCode.QUOTA_STUDENTS_LIMIT
            : ErrorCode.QUOTA_STAFF_LIMIT,
      });
      expect(harness.current()).toBe(1);
    },
  );

  it('fences the canonical student creation sink before INSERT', async () => {
    const create = jest.fn();
    const reservations: unknown[] = [];
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([{ max_students: 0, max_staff: 20 }]),
      students: { count: jest.fn().mockResolvedValue(0), create },
      staff: { count: jest.fn() },
      quota_reservations: heldReservations(null, reservations),
    };
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({
          tenant_id: 'tenant-seat-tag',
          organization_id: 'org-seat-tag',
        }),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'org-seat-tag' }),
      },
      // Tenant-wide admin row: create keeps the profile's school (INV-TENANCY-002).
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    };
    const service = new StudentsMutationsService(
      prisma as never,
      { log: jest.fn() } as never,
      {
        attachGuardian: jest.fn(),
        attachMedicalRecord: jest.fn(),
        attachEnrollment: jest.fn(),
      } as never,
      {
        getPolicy: jest.fn().mockResolvedValue({ enabled: false }),
        enforceAtCreation: jest
          .fn()
          .mockReturnValue({ age: 12, isMinor: false }),
      } as never,
      // Feature 36 FR-002: the sink holds its seat through the real
      // reservation path inside the create transaction.
      new StudentSeatReservation(new QuotaReservationService(prisma as never)),
    );

    await expect(
      service.create(
        {
          first_name: 'Quota',
          last_name: 'Student',
          admission_number: 'QUOTA-STUDENT-TAG',
          date_of_birth: '2012-01-01',
          enrollment_date: '2026-01-01',
          gender: 'female',
        } as never,
        'creator-seat-tag',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.QUOTA_STUDENTS_LIMIT });
    expect(create).not.toHaveBeenCalled();
    expect(reservations).toEqual([]);
  });

  it('fences the canonical staff creation sink before durable rows', async () => {
    const profileUpsert = jest.fn();
    const reservations: unknown[] = [];
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([{ max_students: 100, max_staff: 0 }]),
      students: { count: jest.fn() },
      staff: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 'staff-seat-tag' }),
      },
      profiles: { upsert: profileUpsert },
      public_users: { upsert: jest.fn() },
      quota_reservations: heldReservations(null, reservations),
    };

    await expect(
      createStaffDatabaseRows({
        tx: tx as never,
        auditService: { log: jest.fn() } as never,
        createStaffDto: {
          fullName: 'Quota Staff',
          email: 'quota-staff@example.test',
          role: 'teacher',
          hireDate: '2026-01-01',
        } as never,
        creatorId: 'creator-seat-tag',
        tenantId: 'tenant-seat-tag',
        organizationId: 'org-seat-tag',
        userId: 'user-seat-tag',
        staffNumber: 'STAFF-SEAT-TAG',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.QUOTA_STAFF_LIMIT });
    expect(profileUpsert).not.toHaveBeenCalled();
    expect(reservations).toEqual([]);
  });
});
