/**
 * Feature 36 FR-002 (BP-QUOTA-RESERVATION-001, BP-QUOTA-RESERVATION-AC-001)
 * through the canonical creation sinks: StudentsMutationsService.create and
 * createStaffDatabaseRows reserve a seat before INSERT, inside their own
 * transaction and under the tenant row lock, and commit it with the row. With
 * one remaining unit two concurrent sink calls give exactly one winner; a staff
 * seat held across an ambiguous provider Auth invite stays held until outcome
 * proof permits release.
 */
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { StudentsMutationsService } from '../students/students-mutations.service';
import { StudentSeatReservation } from '../students/student-seat-reservation.helper';
import { createStaffDatabaseRows } from '../staff/staff-core-create.helper';
import { StaffSeatReservation } from '../staff/staff-seat-reservation.helper';
import { QuotaReservationService } from './quota-reservation.service';

jest.mock('../students/student-create-organization.helper', () => ({
  resolveCreateOrganizationId: jest.fn(async () => 'org-a'),
}));
jest.mock('../students/student-creation-calendar-date.helper', () => ({
  resolveStudentCreationCalendarDates: jest.fn(async () => ({
    dateOfBirth: new Date('2015-01-01'),
    enrollmentDate: new Date('2026-01-01'),
  })),
}));
jest.mock('../students/student-create-audit.helper', () => ({
  auditCreatedStudent: jest.fn(),
}));

const T = '11111111-1111-4111-8111-111111111111';
const SAGA = '22222222-2222-4222-8222-222222222222';
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
const code = (p: Promise<unknown>) =>
  p.then(
    () => 'won',
    (e: any) => e.code ?? e.message,
  );

interface SinkDbOptions {
  caps: Record<string, number | null>;
  liveStudents?: Record<string, number>;
  liveStaff?: Record<string, number>;
  noRowLock?: boolean;
}

/** Shared database for two instances; the tenant row lock is a FIFO mutex. */
function makeSinkDb(opts: SinkDbOptions) {
  const students: any[] = [];
  const staff: any[] = [];
  const reservations: any[] = [];
  const sagas = new Map<string, { tenant_id: string; metadata: any }>();
  for (const [t, n] of Object.entries(opts.liveStudents ?? {}))
    for (let i = 0; i < n; i += 1)
      students.push({
        id: `seed-stu-${t}-${i}`,
        tenant_id: t,
        deleted_at: null,
      });
  for (const [t, n] of Object.entries(opts.liveStaff ?? {}))
    for (let i = 0; i < n; i += 1)
      staff.push({ id: `seed-stf-${t}-${i}`, tenant_id: t, deleted_at: null });
  let tail: Promise<void> = Promise.resolve();
  const acquire = (): Promise<() => void> => {
    let release!: () => void;
    const next = new Promise<void>((resolve) => (release = resolve));
    const previous = tail;
    tail = previous.then(() => next);
    return previous.then(() => release);
  };
  const live = (rows: any[], where: any) =>
    rows.filter((r) => r.tenant_id === where.tenant_id && r.deleted_at === null)
      .length;
  const quota_reservations = {
    findUnique: jest.fn(async ({ where }) => {
      const { tenant_id, intent_id } = where.tenant_id_intent_id;
      return (
        reservations.find(
          (r) => r.tenant_id === tenant_id && r.intent_id === intent_id,
        ) ?? null
      );
    }),
    aggregate: jest.fn(async ({ where }) => {
      const units = reservations
        .filter(
          (r) =>
            r.tenant_id === where.tenant_id &&
            r.counter_key === where.counter_key &&
            r.state === where.state,
        )
        .reduce((n, r) => n + r.units, 0);
      if (opts.noRowLock) await tick();
      return { _sum: { units: units || null } };
    }),
    create: jest.fn(async ({ data }) => {
      const row = {
        id: `res-${reservations.length + 1}`,
        outcome_ref: null,
        settled_at: null,
        ...data,
      };
      reservations.push(row);
      return row;
    }),
    updateMany: jest.fn(async ({ where, data }) => {
      const row = reservations.find(
        (r) =>
          r.id === where.id &&
          r.tenant_id === where.tenant_id &&
          r.state === where.state &&
          (where.counter_key === undefined ||
            r.counter_key === where.counter_key),
      );
      if (!row) return { count: 0 };
      Object.assign(row, data);
      return { count: 1 };
    }),
    findFirst: jest.fn(
      async ({ where }) =>
        reservations.find(
          (r) => r.id === where.id && r.tenant_id === where.tenant_id,
        ) ?? null,
    ),
    findMany: jest.fn(async ({ where, take }) =>
      reservations
        .filter(
          (r) => r.tenant_id === where.tenant_id && r.state === where.state,
        )
        .slice(0, take)
        .map((r) => ({ id: r.id, intent_id: r.intent_id })),
    ),
  };
  const shared: any = {
    students: {
      count: jest.fn(async ({ where }) => live(students, where)),
      create: jest.fn(async ({ data }) => {
        const row = {
          id: `stu-${students.length + 1}`,
          deleted_at: null,
          ...data,
        };
        students.push(row);
        return row;
      }),
    },
    staff: {
      count: jest.fn(async ({ where }) => live(staff, where)),
      create: jest.fn(async ({ data }) => {
        const row = {
          id: `stf-${staff.length + 1}`,
          deleted_at: null,
          ...data,
        };
        staff.push(row);
        return row;
      }),
      findFirst: jest.fn(
        async ({ where }) =>
          staff.find(
            (s) =>
              s.tenant_id === where.tenant_id &&
              s.user_id === where.user_id &&
              s.deleted_at === null,
          ) ?? null,
      ),
    },
    quota_reservations,
    security_audit_events: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(async ({ where }) => {
        const saga = sagas.get(where.id);
        return saga &&
          saga.tenant_id === where.tenant_id &&
          where.event_type === 'account_provisioning_attempt'
          ? { metadata: saga.metadata }
          : null;
      }),
    },
    profiles: {
      create: jest.fn(async () => ({})),
      upsert: jest.fn(async () => ({})),
      findUnique: jest.fn(async () => ({
        tenant_id: T,
        organization_id: 'org-a',
      })),
    },
    organizations: { findFirst: jest.fn(async () => ({ id: 'org-a' })) },
    public_users: {
      create: jest.fn(async () => ({})),
      upsert: jest.fn(async () => ({})),
    },
    user_roles: { create: jest.fn(async () => ({})) },
    // Feature 17 (f758c6074): the staff sink writes its employment audit fact in-tx.
    audit_logs: { create: jest.fn(async ({ data }) => data) },
  };
  const $transaction = async (fn: (tx: any) => Promise<unknown>) => {
    let release: (() => void) | null = null;
    const tx: any = {
      ...shared,
      $queryRaw: jest.fn(async (sql: Prisma.Sql) => {
        const tenantId = sql.values[0] as string;
        if (opts.noRowLock) await tick();
        else if (!release) release = await acquire();
        return tenantId in opts.caps
          ? [
              {
                max_students: opts.caps[tenantId],
                max_staff: opts.caps[tenantId],
              },
            ]
          : [];
      }),
    };
    try {
      return await fn(tx);
    } finally {
      if (release) (release as () => void)();
    }
  };
  const prisma: any = { ...shared, $transaction };
  return { prisma, students, staff, reservations, sagas };
}

function sagaMetadata(stage: string, authUserId: string | null) {
  return {
    schema_version: 1,
    normalized_email: 'new.teacher@example.test',
    role: 'teacher',
    frontend_url: '',
    expected_resources: ['profile', 'public_user', 'role', 'staff'],
    effect_fingerprint: 'fp',
    owner_token: 'owner',
    stage,
    auth_user_id: authUserId,
    updated_at: '2026-11-12T00:00:00.000Z',
  };
}

function studentSink(prisma: any) {
  const seats = new StudentSeatReservation(new QuotaReservationService(prisma));
  const consent: any = {
    getPolicy: jest.fn(async () => ({ enabled: false })),
    enforceAtCreation: jest.fn(() => ({ age: 11, isMinor: true })),
    recordConsent: jest.fn(),
  };
  const helpers: any = {
    attachGuardian: jest.fn(),
    attachMedicalRecord: jest.fn(),
    attachEnrollment: jest.fn(),
  };
  return new StudentsMutationsService(
    prisma,
    { log: jest.fn() } as any,
    helpers,
    consent,
    seats,
  );
}

const studentDto = (n: number): any => ({
  first_name: `Learner${n}`,
  last_name: 'Test',
  gender: 'female',
  admission_number: `ADM-${n}`,
  date_of_birth: '2015-01-01',
  enrollment_date: '2026-01-01',
});

function createStaff(
  db: ReturnType<typeof makeSinkDb>,
  userId: string,
  seatReservationId?: string,
) {
  return db.prisma.$transaction((tx: any) =>
    createStaffDatabaseRows({
      tx,
      auditService: { log: jest.fn() } as any,
      createStaffDto: {
        fullName: 'Ada Teacher',
        email: `${userId}@example.test`,
        role: 'teacher',
        hireDate: '2026-01-05',
      } as any,
      creatorId: 'admin-1',
      tenantId: T,
      organizationId: 'org-a',
      userId,
      staffNumber: `STF-${userId}`,
      seatReservationId,
    }),
  );
}

describe('FR-002 canonical student sink: one remaining unit, two instances', () => {
  it('two concurrent student creations for the last seat give exactly one winner', async () => {
    const db = makeSinkDb({ caps: { [T]: 10 }, liveStudents: { [T]: 9 } });
    const outcomes = await Promise.all([
      code(studentSink(db.prisma).create(studentDto(1), 'actor-1')),
      code(studentSink(db.prisma).create(studentDto(2), 'actor-2')),
    ]);
    expect(outcomes.sort()).toEqual(
      [ErrorCode.QUOTA_STUDENTS_LIMIT, 'won'].sort(),
    );
    expect(db.students.filter((s) => s.tenant_id === T)).toHaveLength(10);
    // The winner's hold was committed with its row: nothing is left held.
    expect(db.reservations.map((r) => r.state)).toEqual(['committed']);
    expect(db.reservations[0].outcome_ref).toMatch(/^student:stu-/);
  });

  it('the seat is reserved before INSERT: a denial writes no student row', async () => {
    const db = makeSinkDb({ caps: { [T]: 0 } });
    await expect(
      code(studentSink(db.prisma).create(studentDto(1), 'actor-1')),
    ).resolves.toBe(ErrorCode.QUOTA_STUDENTS_LIMIT);
    expect(db.students).toHaveLength(0);
    expect(db.reservations).toHaveLength(0);
  });

  it('MUTATION removing the tenant row lock lets both student creations win', async () => {
    const db = makeSinkDb({
      caps: { [T]: 10 },
      liveStudents: { [T]: 9 },
      noRowLock: true,
    });
    const outcomes = await Promise.all([
      code(studentSink(db.prisma).create(studentDto(1), 'actor-1')),
      code(studentSink(db.prisma).create(studentDto(2), 'actor-2')),
    ]);
    expect(outcomes).toEqual(['won', 'won']);
  });
});

describe('FR-002 canonical staff sink', () => {
  it('two concurrent staff creations for the last seat give exactly one winner', async () => {
    const db = makeSinkDb({ caps: { [T]: 3 }, liveStaff: { [T]: 2 } });
    const outcomes = await Promise.all([
      code(createStaff(db, 'user-1')),
      code(createStaff(db, 'user-2')),
    ]);
    expect(outcomes.sort()).toEqual(
      [ErrorCode.QUOTA_STAFF_LIMIT, 'won'].sort(),
    );
    expect(db.staff.filter((s) => s.user_id)).toHaveLength(1);
    expect(db.reservations.map((r) => r.state)).toEqual(['committed']);
  });

  it('an ambiguous provider Auth invite keeps the staff seat held until outcome proof', async () => {
    const db = makeSinkDb({ caps: { [T]: 1 } });
    const reservations = new QuotaReservationService(db.prisma);
    const seats = new StaffSeatReservation(db.prisma, reservations);
    db.sagas.set(SAGA, {
      tenant_id: T,
      metadata: sagaMetadata('auth_dispatching', null),
    });

    const reservationId = await seats.holdBeforeInvite(T, SAGA);
    // The invite response is lost: the saga stays in auth_dispatching.
    await expect(
      seats.settleAfterFailure(T, reservationId, SAGA),
    ).resolves.toBe('held');
    expect(db.reservations.find((r) => r.id === reservationId)?.state).toBe(
      'held',
    );
    // The held seat counts: no other creation can take it.
    await expect(code(createStaff(db, 'user-2'))).resolves.toBe(
      ErrorCode.QUOTA_STAFF_LIMIT,
    );

    // Auth rollback unconfirmed is still ambiguous.
    db.sagas.get(SAGA)!.metadata = sagaMetadata(
      'cleanup_pending',
      'auth-user-1',
    );
    await expect(
      seats.settleAfterFailure(T, reservationId, SAGA),
    ).resolves.toBe('held');

    // Proof the effect did not happen releases it; the unit is then usable once.
    db.sagas.get(SAGA)!.metadata = sagaMetadata('failed', 'auth-user-1');
    await expect(
      seats.settleAfterFailure(T, reservationId, SAGA),
    ).resolves.toBe('released');
    await expect(code(createStaff(db, 'user-2'))).resolves.toBe('won');
    await expect(code(createStaff(db, 'user-3'))).resolves.toBe(
      ErrorCode.QUOTA_STAFF_LIMIT,
    );
  });

  it('a seat held before the invite is committed by the staff INSERT, not taken twice', async () => {
    const db = makeSinkDb({ caps: { [T]: 1 } });
    const seats = new StaffSeatReservation(
      db.prisma,
      new QuotaReservationService(db.prisma),
    );
    const reservationId = await seats.holdBeforeInvite(T, SAGA);
    await expect(code(createStaff(db, 'user-1', reservationId))).resolves.toBe(
      'won',
    );
    expect(db.reservations).toHaveLength(1);
    expect(db.reservations[0]).toMatchObject({
      state: 'committed',
      outcome_ref: 'staff:stf-1',
    });
  });

  it('a seat denied before the invite means no invite may be sent', async () => {
    const db = makeSinkDb({ caps: { [T]: 1 }, liveStaff: { [T]: 1 } });
    const seats = new StaffSeatReservation(
      db.prisma,
      new QuotaReservationService(db.prisma),
    );
    await expect(code(seats.holdBeforeInvite(T, SAGA))).resolves.toBe(
      ErrorCode.QUOTA_STAFF_LIMIT,
    );
    expect(db.reservations).toHaveLength(0);
  });

  it('committing a pre-held seat that is no longer held refuses the INSERT', async () => {
    const db = makeSinkDb({ caps: { [T]: 1 } });
    const reservations = new QuotaReservationService(db.prisma);
    const seats = new StaffSeatReservation(db.prisma, reservations);
    const reservationId = await seats.holdBeforeInvite(T, SAGA);
    await reservations.recordOutcome(T, reservationId, {
      kind: 'not_effected',
      proof_ref: 'p',
    });
    await expect(code(createStaff(db, 'user-1', reservationId))).resolves.toBe(
      ErrorCode.LIFECYCLE_INTENT_CONFLICT,
    );
  });
});
