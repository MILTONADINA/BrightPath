import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { QuotaCounterKey, type SeatQuotaKey } from './quota-counter-key';
import { assertTenantSeatAvailable } from './tenant-seat-quota.helper';
import {
  commitSeatUnit,
  holdSeatUnit,
  releaseSeatUnit,
} from './seat-reservation.helper';

/**
 * In-memory stand-in for the tenant row lock and the three tables the seat
 * fence touches. A transaction takes the tenant lock at its FOR UPDATE read and
 * keeps it to the end, as PostgreSQL does for the row.
 */
interface Reservation {
  id: string;
  tenant_id: string;
  counter_key: string;
  intent_id: string;
  state: string;
  outcome_ref: string | null;
  release_proof: string | null;
}

interface Store {
  maxStudents: number | null;
  maxStaff: number | null;
  students: number;
  staff: number;
  reservations: Reservation[];
  lockTail: Promise<void>;
  seq: number;
}

function newStore(maxStudents: number | null, maxStaff: number | null): Store {
  return {
    maxStudents,
    maxStaff,
    students: 0,
    staff: 0,
    reservations: [],
    lockTail: Promise.resolve(),
    seq: 0,
  };
}

function sqlText(query: unknown): string {
  return ((query as Prisma.Sql).strings ?? []).join(' ').replace(/\s+/g, ' ');
}

function matches(row: Reservation, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(
    ([field, value]) => row[field as keyof Reservation] === value,
  );
}

function fakeTx(store: Store, held: { release?: () => void }) {
  return {
    $queryRaw: async (query: Prisma.Sql) => {
      if (sqlText(query).includes('FOR UPDATE')) {
        const predecessor = store.lockTail;
        store.lockTail = new Promise<void>((resolve) => {
          held.release = resolve;
        });
        await predecessor;
      }
      return [{ max_students: store.maxStudents, max_staff: store.maxStaff }];
    },
    students: {
      count: async () => store.students,
      create: async () => {
        store.students += 1;
        return { id: `student-${store.students}` };
      },
    },
    staff: {
      count: async () => store.staff,
    },
    quota_reservations: {
      findFirst: async ({ where }: { where: Record<string, unknown> }) =>
        store.reservations.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        store.seq += 1;
        const row: Reservation = {
          id: `res-${store.seq}`,
          tenant_id: String(data.tenant_id),
          counter_key: String(data.counter_key),
          intent_id: String(data.intent_id),
          state: String(data.state),
          outcome_ref: null,
          release_proof: null,
        };
        store.reservations.push(row);
        return { id: row.id };
      },
      count: async ({ where }: { where: Record<string, unknown> }) =>
        store.reservations.filter((row) => matches(row, where)).length,
      updateMany: async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Partial<Reservation>;
      }) => {
        const rows = store.reservations.filter((row) => matches(row, where));
        rows.forEach((row) => Object.assign(row, data));
        return { count: rows.length };
      },
    },
  };
}

type FakeTx = ReturnType<typeof fakeTx>;

async function runTransaction<T>(
  store: Store,
  work: (tx: FakeTx) => Promise<T>,
): Promise<T> {
  const held: { release?: () => void } = {};
  try {
    return await work(fakeTx(store, held));
  } finally {
    held.release?.();
  }
}

/** One seat create as a sink runs it: fence, hold, INSERT, commit the unit. */
function createSeat(
  store: Store,
  key: SeatQuotaKey,
  tenantId: string,
  intentId: string,
) {
  return runTransaction(store, async (tx) => {
    await assertTenantSeatAvailable(tx as never, tenantId, key);
    const hold = await holdSeatUnit(tx as never, tenantId, key, intentId);
    if (key === QuotaCounterKey.MAX_STUDENTS) {
      store.students += 1;
    } else {
      store.staff += 1;
    }
    await commitSeatUnit(tx as never, tenantId, hold.id, `row-${intentId}`);
    return hold.id;
  });
}

describe('FR-002 quota reservation of the last seat unit', () => {
  it('FR-002 exactly one of two concurrent last-unit creates wins, 1000 runs', async () => {
    for (let run = 0; run < 1000; run += 1) {
      const store = newStore(1, 1);
      const outcomes = await Promise.allSettled([
        createSeat(
          store,
          QuotaCounterKey.MAX_STUDENTS,
          'tenant-fr002',
          `a-${run}`,
        ),
        createSeat(
          store,
          QuotaCounterKey.MAX_STUDENTS,
          'tenant-fr002',
          `b-${run}`,
        ),
      ]);
      const won = outcomes.filter((o) => o.status === 'fulfilled');
      const lost = outcomes.filter(
        (o): o is PromiseRejectedResult => o.status === 'rejected',
      );
      expect(won).toHaveLength(1);
      expect(lost).toHaveLength(1);
      expect(lost[0].reason).toMatchObject({
        code: ErrorCode.QUOTA_STUDENTS_LIMIT,
      });
      expect(store.students).toBe(1);
    }
  });

  it('FR-002 an ambiguous held unit keeps counting against the cap', async () => {
    const store = newStore(1, 1);
    // First request reserves the unit, then its response is lost before any
    // outcome is proven: it stays HELD and is never released by timeout.
    await runTransaction(store, async (tx) => {
      await assertTenantSeatAvailable(
        tx as never,
        'tenant-fr002',
        QuotaCounterKey.MAX_STAFF,
      );
      await holdSeatUnit(
        tx as never,
        'tenant-fr002',
        QuotaCounterKey.MAX_STAFF,
        'ambiguous',
      );
    });

    await expect(
      runTransaction(store, (tx) =>
        assertTenantSeatAvailable(
          tx as never,
          'tenant-fr002',
          QuotaCounterKey.MAX_STAFF,
        ),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.QUOTA_STAFF_LIMIT });
    expect(store.reservations[0].state).toBe('HELD');
  });

  it('FR-002 a held unit is released only with an outcome proof', async () => {
    const store = newStore(null, null);
    const id = await runTransaction(store, async (tx) => {
      const hold = await holdSeatUnit(
        tx as never,
        'tenant-fr002',
        QuotaCounterKey.MAX_STUDENTS,
        'release-me',
      );
      return hold.id;
    });

    await expect(
      runTransaction(store, (tx) =>
        releaseSeatUnit(tx as never, 'tenant-fr002', id, 'TIMEOUT'),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.QUOTA_RESERVATION_OUTCOME_REQUIRED,
    });
    expect(store.reservations[0].state).toBe('HELD');

    await runTransaction(store, (tx) =>
      releaseSeatUnit(tx as never, 'tenant-fr002', id, 'ROLLED_BACK'),
    );
    expect(store.reservations[0]).toMatchObject({
      state: 'RELEASED',
      release_proof: 'ROLLED_BACK',
    });
  });

  it('FR-002 a committed unit cannot be released and names its created row', async () => {
    const store = newStore(null, null);
    const id = await runTransaction(store, async (tx) => {
      const hold = await holdSeatUnit(
        tx as never,
        'tenant-fr002',
        QuotaCounterKey.MAX_STUDENTS,
        'committed',
      );
      await commitSeatUnit(tx as never, 'tenant-fr002', hold.id, 'student-9');
      return hold.id;
    });

    expect(store.reservations[0]).toMatchObject({
      state: 'COMMITTED',
      outcome_ref: 'student-9',
    });
    await expect(
      runTransaction(store, (tx) =>
        releaseSeatUnit(tx as never, 'tenant-fr002', id, 'NOT_EFFECTED'),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.QUOTA_RESERVATION_CONFLICT });
  });

  it('FR-002 the same intent replays to one reservation and cannot move counters', async () => {
    const store = newStore(null, null);
    const first = await runTransaction(store, (tx) =>
      holdSeatUnit(
        tx as never,
        'tenant-fr002',
        QuotaCounterKey.MAX_STUDENTS,
        'same-intent',
      ),
    );
    const replay = await runTransaction(store, (tx) =>
      holdSeatUnit(
        tx as never,
        'tenant-fr002',
        QuotaCounterKey.MAX_STUDENTS,
        'same-intent',
      ),
    );

    expect(replay).toEqual({ id: first.id, replayed: true, state: 'HELD' });
    expect(store.reservations).toHaveLength(1);
    await expect(
      runTransaction(store, (tx) =>
        holdSeatUnit(
          tx as never,
          'tenant-fr002',
          QuotaCounterKey.MAX_STAFF,
          'same-intent',
        ),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.QUOTA_RESERVATION_CONFLICT });
  });
});
