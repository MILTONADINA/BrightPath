/**
 * Feature 36 US-36.6 (BP-QUOTA-RESERVATION-AC-001) at the staff creation sink:
 * two instances race for the last staff seat before the provider Auth invite;
 * exactly one obtains it and the other is denied before any invite. The
 * winner's invite outcome is ambiguous, so its reservation is retained until
 * outcome proof (the durable provisioning saga) permits commit or release.
 * The reconcile path settles held reservations only from that proof, one
 * tenant at a time, and is disabled until a schedule is approved. Each
 * property also runs under a named mutation that must make it fail.
 */
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { createStaffDatabaseRows } from '../staff/staff-core-create.helper';
import { StaffSeatReservation } from '../staff/staff-seat-reservation.helper';
import * as reconcileHelper from './quota-reservation-reconcile.helper';
import { QuotaReservationService } from './quota-reservation.service';

const A = '11111111-1111-4111-8111-111111111111';
const B = '33333333-3333-4333-8333-333333333333';
const SAGA_1 = '22222222-2222-4222-8222-222222222221';
const SAGA_2 = '22222222-2222-4222-8222-222222222222';
const code = (p: Promise<unknown>) =>
  p.then(
    () => 'won',
    (e: any) => e.code ?? e.message,
  );

afterEach(() => jest.restoreAllMocks());

function meta(stage: string, authUserId: string | null = null) {
  return {
    schema_version: 1,
    normalized_email: 'teacher@example.test',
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

/** Staff-only shared database; `ignoreHeld` is the "held seats do not count" mutation. */
function makeDb(caps: Record<string, number>, ignoreHeld = false) {
  const staff: any[] = [];
  const reservations: any[] = [];
  const sagas = new Map<string, { tenant_id: string; metadata: any }>();
  let tail: Promise<void> = Promise.resolve();
  const acquire = (): Promise<() => void> => {
    let release!: () => void;
    const next = new Promise<void>((resolve) => (release = resolve));
    const previous = tail;
    tail = previous.then(() => next);
    return previous.then(() => release);
  };
  const shared: any = {
    staff: {
      count: jest.fn(
        async ({ where }) =>
          staff.filter(
            (s) => s.tenant_id === where.tenant_id && s.deleted_at === null,
          ).length,
      ),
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
    students: { count: jest.fn(async () => 0) },
    quota_reservations: {
      findUnique: jest.fn(async ({ where }) => {
        const { tenant_id, intent_id } = where.tenant_id_intent_id;
        return (
          reservations.find(
            (r) => r.tenant_id === tenant_id && r.intent_id === intent_id,
          ) ?? null
        );
      }),
      aggregate: jest.fn(async ({ where }) => {
        if (ignoreHeld) return { _sum: { units: null } };
        const units = reservations
          .filter(
            (r) =>
              r.tenant_id === where.tenant_id &&
              r.counter_key === where.counter_key &&
              r.state === where.state,
          )
          .reduce((n, r) => n + r.units, 0);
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
    },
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
    },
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
        if (!release) release = await acquire();
        return tenantId in caps
          ? [{ max_students: caps[tenantId], max_staff: caps[tenantId] }]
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
  return { prisma, staff, reservations, sagas };
}

type Db = ReturnType<typeof makeDb>;

function createStaff(
  db: Db,
  tenantId: string,
  userId: string,
  seatReservationId?: string,
) {
  return db.prisma.$transaction((tx: any) =>
    createStaffDatabaseRows({
      tx,
      auditService: { log: jest.fn() } as any,
      createStaffDto: {
        fullName: 'Ada Teacher',
        email: `${userId}@x.test`,
        role: 'teacher',
        hireDate: '2026-01-05',
      } as any,
      creatorId: 'admin',
      tenantId,
      organizationId: `org-${tenantId}`,
      userId,
      staffNumber: `STF-${userId}`,
      seatReservationId,
    }),
  );
}

/** Two instances race to hold the last staff seat before their invites. */
async function lastSeatRace(db: Db) {
  const instance1 = new StaffSeatReservation(
    db.prisma,
    new QuotaReservationService(db.prisma),
  );
  const instance2 = new StaffSeatReservation(
    db.prisma,
    new QuotaReservationService(db.prisma),
  );
  db.sagas.set(SAGA_1, { tenant_id: A, metadata: meta('reserved') });
  db.sagas.set(SAGA_2, { tenant_id: A, metadata: meta('reserved') });
  const outcomes = await Promise.all([
    code(instance1.holdBeforeInvite(A, SAGA_1)),
    code(instance2.holdBeforeInvite(A, SAGA_2)),
  ]);
  return { instance1, outcomes };
}

const singleWinner = (outcomes: string[]) =>
  outcomes.filter((o) => o === 'won').length === 1 &&
  outcomes.filter((o) => o === ErrorCode.QUOTA_STAFF_LIMIT).length === 1;

/** The winner's invite is ambiguous; its hold must survive and keep fencing the cap. */
async function ambiguousWinnerRetainsSeat(db: Db): Promise<boolean> {
  const { instance1, outcomes } = await lastSeatRace(db);
  if (!singleWinner(outcomes)) return false;
  const winner = db.reservations.find((r) => r.state === 'held');
  if (!winner) return false;
  const sagaId = winner.intent_id.slice('staff-seat:'.length);
  db.sagas.get(sagaId)!.metadata = meta('auth_dispatching');
  const settled = await instance1.settleAfterFailure(A, winner.id, sagaId);
  const stillHeld =
    db.reservations.find((r) => r.id === winner.id)?.state === 'held';
  const another = await code(createStaff(db, A, 'late-user'));
  return (
    settled === 'held' && stillHeld && another === ErrorCode.QUOTA_STAFF_LIMIT
  );
}

describe('US-36.6 staff seat reservation across two instances', () => {
  it('BP-QUOTA-RESERVATION-AC-001: one remaining staff seat, two instances: exactly one winner, denied before any invite', async () => {
    const db = makeDb({ [A]: 1 });
    const { outcomes } = await lastSeatRace(db);
    expect(singleWinner(outcomes)).toBe(true);
    expect(db.reservations.filter((r) => r.state === 'held')).toHaveLength(1);
  });

  it("BP-QUOTA-RESERVATION-AC-001: the winner's ambiguous effect retains its reservation until outcome proof", async () => {
    await expect(ambiguousWinnerRetainsSeat(makeDb({ [A]: 1 }))).resolves.toBe(
      true,
    );
  });

  it('MUTATION held seats not counted: the ambiguous hold stops fencing the cap', async () => {
    await expect(
      ambiguousWinnerRetainsSeat(makeDb({ [A]: 1 }, true)),
    ).resolves.toBe(false);
  });

  it('MUTATION an indeterminate saga read as failure releases the ambiguous hold', async () => {
    jest
      .spyOn(reconcileHelper, 'staffSeatOutcomeProof')
      .mockResolvedValue({ kind: 'not_effected', proof_ref: 'forged' });
    await expect(ambiguousWinnerRetainsSeat(makeDb({ [A]: 1 }))).resolves.toBe(
      false,
    );
  });

  it('a resumed provisioning saga reuses its own hold instead of taking a second seat', async () => {
    const db = makeDb({ [A]: 2 });
    const seats = new StaffSeatReservation(
      db.prisma,
      new QuotaReservationService(db.prisma),
    );
    const first = await seats.holdBeforeInvite(A, SAGA_1);
    const again = await seats.holdBeforeInvite(A, SAGA_1);
    expect(again).toBe(first);
    expect(db.reservations).toHaveLength(1);
  });

  it("another tenant is unaffected by tenant A's held seat", async () => {
    const db = makeDb({ [A]: 1, [B]: 1 });
    await lastSeatRace(db);
    await expect(code(createStaff(db, B, 'b-user'))).resolves.toBe('won');
  });
});

describe('US-36.6 reconcile held reservations from outcome proof', () => {
  async function heldScenario() {
    const db = makeDb({ [A]: 5, [B]: 5 });
    const reservations = new QuotaReservationService(db.prisma);
    const seats = new StaffSeatReservation(db.prisma, reservations);
    const sagas = {
      failed: '44444444-4444-4444-8444-444444444441',
      completed: '44444444-4444-4444-8444-444444444442',
      dispatching: '44444444-4444-4444-8444-444444444443',
      cleanup: '44444444-4444-4444-8444-444444444444',
      completedNoRow: '44444444-4444-4444-8444-444444444445',
    };
    db.sagas.set(sagas.failed, {
      tenant_id: A,
      metadata: meta('failed', 'u-failed'),
    });
    db.sagas.set(sagas.completed, {
      tenant_id: A,
      metadata: meta('completed', 'u-done'),
    });
    db.sagas.set(sagas.dispatching, {
      tenant_id: A,
      metadata: meta('auth_dispatching'),
    });
    db.sagas.set(sagas.cleanup, {
      tenant_id: A,
      metadata: meta('cleanup_pending', 'u-clean'),
    });
    db.sagas.set(sagas.completedNoRow, {
      tenant_id: A,
      metadata: meta('setup_in_doubt', 'u-missing'),
    });
    const ids: Record<string, string> = {};
    for (const [name, sagaId] of Object.entries(sagas))
      ids[name] = await seats.holdBeforeInvite(A, sagaId);
    // The completed saga's staff row exists (written by another reconciler).
    db.staff.push({
      id: 'stf-done',
      tenant_id: A,
      user_id: 'u-done',
      deleted_at: null,
    });
    const otherTenant = await seats.holdBeforeInvite(
      B,
      '55555555-5555-4555-8555-555555555555',
    );
    return { db, reservations, ids, otherTenant };
  }

  it('is disabled by default: nothing is read or settled', async () => {
    const { db, reservations } = await heldScenario();
    const result = await reconcileHelper.reconcileHeldQuotaReservations(
      { prisma: db.prisma, reservations },
      A,
    );
    expect(result).toEqual({
      enabled: false,
      scanned: 0,
      committed: 0,
      released: 0,
      held: 0,
    });
    expect(db.prisma.quota_reservations.findMany).not.toHaveBeenCalled();
    expect(reconcileHelper.QUOTA_RESERVATION_RECONCILE_ENABLED).toBe(false);
  });

  it('settles only proven outcomes, keeps ambiguous holds, and stays inside one tenant', async () => {
    const { db, reservations, ids, otherTenant } = await heldScenario();
    const result = await reconcileHelper.reconcileHeldQuotaReservations(
      { prisma: db.prisma, reservations },
      A,
      { enabled: true },
    );
    expect(result).toEqual({
      enabled: true,
      scanned: 5,
      committed: 1,
      released: 1,
      held: 3,
    });
    const state = (id: string) =>
      db.reservations.find((r) => r.id === id)?.state;
    expect(state(ids.failed)).toBe('released');
    expect(state(ids.completed)).toBe('committed');
    expect(
      db.reservations.find((r) => r.id === ids.completed)?.outcome_ref,
    ).toBe('staff:stf-done');
    expect(state(ids.dispatching)).toBe('held');
    expect(state(ids.cleanup)).toBe('held');
    expect(state(ids.completedNoRow)).toBe('held');
    expect(state(otherTenant)).toBe('held');
  });

  it('reads at most 100 held reservations per call', async () => {
    const { db, reservations } = await heldScenario();
    await reconcileHelper.reconcileHeldQuotaReservations(
      { prisma: db.prisma, reservations },
      A,
      {
        enabled: true,
        limit: 5000,
      },
    );
    expect(db.prisma.quota_reservations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 100,
        where: { tenant_id: A, state: 'held' },
      }),
    );
  });

  it('a saga owned by another tenant is no proof', async () => {
    const db = makeDb({ [A]: 1 });
    db.sagas.set(SAGA_1, { tenant_id: B, metadata: meta('failed') });
    await expect(
      reconcileHelper.staffSeatOutcomeProof(db.prisma, A, SAGA_1),
    ).resolves.toEqual({
      kind: 'indeterminate',
    });
  });
});
