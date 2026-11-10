import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import {
  holdStaffSeatUnit,
  releaseStaffSeatHold,
  releaseStaffSeatHoldNotEffected,
} from './staff-seat-hold.helper';

/**
 * feature-36 FR-002: the staff invite holds a seat unit before the external
 * effect. These tests drive the real hold helper against an in-memory store
 * that stands for the tenant row, staff rows and quota_reservations.
 */
interface Row {
  id: string;
  tenant_id: string;
  counter_key: string;
  intent_id: string;
  state: string;
  release_proof: string | null;
}

function fakePrisma(maxStaff: number, staffRows = 0) {
  const rows: Row[] = [];
  let seq = 0;
  const matches = (row: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([field, value]) => {
      if (field === 'id' && typeof value === 'object' && value !== null) {
        return row.id !== (value as { not: string }).not;
      }
      return row[field as keyof Row] === value;
    });
  const tx = {
    $queryRaw: async () => [{ max_students: null, max_staff: maxStaff }],
    staff: {
      count: async () => staffRows,
    },
    students: { count: async () => 0 },
    quota_reservations: {
      findFirst: async ({ where }: { where: Record<string, unknown> }) =>
        rows.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        seq += 1;
        const row: Row = {
          id: `hold-${seq}`,
          tenant_id: String(data.tenant_id),
          counter_key: String(data.counter_key),
          intent_id: String(data.intent_id),
          state: String(data.state),
          release_proof: null,
        };
        rows.push(row);
        return { id: row.id };
      },
      count: async ({ where }: { where: Record<string, unknown> }) =>
        rows.filter((row) => matches(row, where)).length,
      updateMany: async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Partial<Row>;
      }) => {
        const hit = rows.filter((row) => matches(row, where));
        hit.forEach((row) => Object.assign(row, data));
        return { count: hit.length };
      },
    },
  };
  const prisma = {
    // Like Prisma, a throwing transaction leaves no writes behind.
    $transaction: async (work: (t: typeof tx) => Promise<unknown>) => {
      const before = rows.map((row) => ({ ...row }));
      try {
        return await work(tx);
      } catch (error) {
        rows.splice(0, rows.length, ...before);
        throw error;
      }
    },
  };
  return { prisma: prisma as unknown as PrismaService, rows };
}

const SAGA_A = '6f1c3c1e-0000-4000-8000-00000000000a';
const SAGA_B = '6f1c3c1e-0000-4000-8000-00000000000b';

describe('FR-002 staff seat unit hold before the invite', () => {
  it('admits its own unit at the last free seat', async () => {
    const { prisma, rows } = fakePrisma(1, 0);

    const id = await holdStaffSeatUnit(prisma, 'tenant-1', SAGA_A);

    expect(id).toBe('hold-1');
    expect(rows).toEqual([
      expect.objectContaining({
        counter_key: QuotaCounterKey.MAX_STAFF,
        intent_id: SAGA_A,
        state: 'HELD',
      }),
    ]);
  });

  it('refuses a second staff unit at the cap and creates no reservation', async () => {
    const { prisma, rows } = fakePrisma(1, 0);
    await holdStaffSeatUnit(prisma, 'tenant-1', SAGA_A);

    await expect(
      holdStaffSeatUnit(prisma, 'tenant-1', SAGA_B),
    ).rejects.toMatchObject({ code: ErrorCode.QUOTA_STAFF_LIMIT });
    expect(rows).toHaveLength(1);
  });

  it('replays a retried saga to the same unit without counting it twice', async () => {
    const { prisma, rows } = fakePrisma(2, 0);

    const first = await holdStaffSeatUnit(prisma, 'tenant-1', SAGA_A);
    const retry = await holdStaffSeatUnit(prisma, 'tenant-1', SAGA_A);

    expect(retry).toBe(first);
    expect(rows).toHaveLength(1);
  });

  it('frees the unit only with a ROLLED_BACK proof, then admits the next saga', async () => {
    const { prisma, rows } = fakePrisma(1, 0);
    await holdStaffSeatUnit(prisma, 'tenant-1', SAGA_A);

    await releaseStaffSeatHold(prisma, 'tenant-1', 'hold-1');
    expect(rows[0]).toMatchObject({
      state: 'RELEASED',
      release_proof: 'ROLLED_BACK',
    });
    await expect(holdStaffSeatUnit(prisma, 'tenant-1', SAGA_B)).resolves.toBe(
      'hold-2',
    );
  });

  it('BP-QUOTA-RESERVATION-001 FR-002: a replayed intent whose unit was released is refused and gets no new row', async () => {
    const { prisma, rows } = fakePrisma(1, 0);
    await holdStaffSeatUnit(prisma, 'tenant-1', SAGA_A);
    await releaseStaffSeatHold(prisma, 'tenant-1', 'hold-1');

    await expect(
      holdStaffSeatUnit(prisma, 'tenant-1', SAGA_A),
    ).rejects.toMatchObject({ code: ErrorCode.QUOTA_RESERVATION_CONFLICT });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ state: 'RELEASED' });
  });

  it('BP-QUOTA-RESERVATION-001 FR-002: a new attempt under a new intent gets a new hold row', async () => {
    const { prisma, rows } = fakePrisma(1, 0);
    await holdStaffSeatUnit(prisma, 'tenant-1', SAGA_A);
    await releaseStaffSeatHold(prisma, 'tenant-1', 'hold-1');

    await expect(holdStaffSeatUnit(prisma, 'tenant-1', SAGA_B)).resolves.toBe(
      'hold-2',
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ id: 'hold-1', state: 'RELEASED' });
    expect(rows[1]).toMatchObject({ id: 'hold-2', state: 'HELD' });
  });

  it('BP-QUOTA-RESERVATION-001 FR-002: a NOT_EFFECTED release frees the unit and records the proof', async () => {
    const { prisma, rows } = fakePrisma(1, 0);
    await holdStaffSeatUnit(prisma, 'tenant-1', SAGA_A);

    await releaseStaffSeatHoldNotEffected(prisma, 'tenant-1', 'hold-1');
    expect(rows[0]).toMatchObject({
      state: 'RELEASED',
      release_proof: 'NOT_EFFECTED',
    });
  });
});
