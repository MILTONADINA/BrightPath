import { Test, TestingModule } from '@nestjs/testing';
import { BoardingWardenService } from './boarding-warden.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  getRollCall,
  openRollCall,
  submitRollCall,
} from './boarding-roll-call.helper';

/**
 * R5-05 regression: the Warden Dashboard called /boarding/warden/stats,
 * /boarding/houses and /boarding/attendance which had no backend handler (404,
 * which the dashboard escalated to a full-page ErrorState). These tests pin the
 * new handlers to tenant-scoped, parameter-bound $queryRaw.
 */
describe('BoardingWardenService (R5-05)', () => {
  let service: BoardingWardenService;
  const queryRaw = jest.fn();
  const transaction = jest.fn((callback: (tx: unknown) => unknown) =>
    callback({ $queryRaw: queryRaw }),
  );
  const mockPrisma = { $queryRaw: queryRaw, $transaction: transaction };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoardingWardenService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(BoardingWardenService);
  });

  afterEach(() => jest.clearAllMocks());

  const boundValues = () => queryRaw.mock.calls[0][0].values as unknown[];
  const querySql = () => queryRaw.mock.calls[0][0].strings.join('');

  it('getStats binds tenant id and maps bigint aggregates to numbers', async () => {
    queryRaw.mockResolvedValue([
      { hostels: 4n, capacity: 200n, occupancy: 150n, pending_requests: 5n },
    ]);

    const result = await service.getStats('tenant-1');

    expect(boundValues()).toContain('tenant-1');
    expect(result).toEqual({
      hostels: 4,
      capacity: 200,
      occupancy: 150,
      pendingRequests: 5,
    });
    // student soft-delete does not cascade to this raw table, so both live
    // counters must join students.deleted_at instead of retaining withdrawn rows.
    expect(querySql()).toMatch(
      /boarding_house_allocations a[\s\S]*JOIN public\.students s[\s\S]*s\.deleted_at IS NULL/,
    );
    // Operational dashboard counts are current-year only; retained active and
    // pending rows from the prior year must not inflate today's occupancy.
    expect(querySql().match(/JOIN public\.academic_years y/g)).toHaveLength(2);
    expect(querySql().match(/y\.is_current = true/g)).toHaveLength(2);
  });

  it('listHouses scopes to the tenant', async () => {
    queryRaw.mockResolvedValue([]);
    await service.listHouses('tenant-2');
    expect(boundValues()).toContain('tenant-2');
    expect(querySql()).toMatch(
      /boarding_house_allocations a[\s\S]*EXISTS[\s\S]*students s[\s\S]*s\.deleted_at IS NULL/,
    );
    expect(querySql()).toMatch(
      /EXISTS[\s\S]*academic_years y[\s\S]*y\.is_current = true/,
    );
  });

  it('listAttendance clamps the limit and scopes to the tenant', async () => {
    queryRaw.mockResolvedValue([]);
    await service.listAttendance('tenant-3', 9999);
    const values = boundValues();
    expect(values).toContain('tenant-3');
    expect(values).toContain(100);
  });

  it('BP-BOARDING-ROLL-CALL-001: the legacy markAttendance upsert is removed; the service has no per-learner write', () => {
    expect('markAttendance' in service).toBe(false);
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('maps a missing ownership column to the exact pending migration 503', async () => {
    queryRaw.mockRejectedValueOnce({ code: '42703' });
    await expect(service.listHouses('tenant-1')).rejects.toMatchObject({
      status: 503,
      migration: '20260902090000_boarding_organization_ownership.sql',
    });
  });
});

/**
 * BPA-BOARDING D3 (feature 06) roll call: the real roll-call helpers behind the
 * warden routes, against stateful in-memory roll, entry and submission tables.
 */
describe('BPA-BOARDING D3', () => {
  const TENANT = 'tenant-1';
  const ORG = 'school-a';
  const DORM = '40000000-0000-4000-8000-000000000001';
  const L1 = '10000000-0000-4000-8000-000000000001';
  const L2 = '10000000-0000-4000-8000-000000000002';
  const L3 = '10000000-0000-4000-8000-000000000003';
  const HOUSE_PARENT = '60000000-0000-4000-8000-000000000001';
  const OTHER_PARENT = '60000000-0000-4000-8000-000000000002';
  const SCOPE = { tenantWide: false, organizationIds: [ORG] };
  type Row = Record<string, unknown>;

  const same = (a: unknown, b: unknown) =>
    a instanceof Date && b instanceof Date
      ? a.getTime() === b.getTime()
      : a === b;
  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (
        value !== null &&
        typeof value === 'object' &&
        !(value instanceof Date)
      ) {
        const v = value as Row;
        if ('in' in v)
          return (v.in as unknown[]).some((x) => same(row[key], x));
        return true;
      }
      return same(row[key], value);
    });

  function fake() {
    const rollCalls: Row[] = [];
    const entries: Row[] = [];
    const submissions: Row[] = [];
    let seq = 0;
    const tables = {
      dormitories: {
        findFirst: jest.fn(async () => ({ id: DORM, organization_id: ORG })),
      },
      bed_allocations: {
        findMany: jest.fn(async (args?: { cursor?: unknown }) =>
          args?.cursor
            ? []
            : [
                { id: 'bed-1', student_id: L1 },
                { id: 'bed-2', student_id: L2 },
                { id: 'bed-3', student_id: L3 },
              ],
        ),
      },
      boarding_roll_calls: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            rollCalls.find((r) => matches(r, where)) ?? null,
        ),
        create: jest.fn(async ({ data }: { data: Row }) => {
          const row = { ...data, id: `roll-${++seq}` };
          rollCalls.push(row);
          return row;
        }),
        updateMany: jest.fn(async ({ where }: { where: Row }) => {
          const hit = rollCalls.filter((r) => matches(r, where));
          hit.forEach((r) => (r.version = (r.version as number) + 1));
          return { count: hit.length };
        }),
      },
      boarding_roll_call_entries: {
        createMany: jest.fn(async ({ data }: { data: Row[] }) => {
          data.forEach((r) =>
            entries.push({ ...r, marked_by: null, marked_at: null }),
          );
          return { count: data.length };
        }),
        count: jest.fn(
          async ({ where }: { where: Row }) =>
            entries.filter((r) => matches(r, where)).length,
        ),
        findMany: jest.fn(async ({ where }: { where: Row }) =>
          entries
            .filter((r) => matches(r, where))
            .sort((a, b) =>
              String(a.student_id).localeCompare(String(b.student_id)),
            ),
        ),
        updateMany: jest.fn(
          async ({ where, data }: { where: Row; data: Row }) => {
            const hit = entries.filter((r) => matches(r, where));
            hit.forEach((r) => Object.assign(r, data));
            return { count: hit.length };
          },
        ),
      },
      boarding_roll_call_submissions: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            submissions.find((r) => matches(r, where)) ?? null,
        ),
        findMany: jest.fn(async ({ where }: { where: Row }) =>
          submissions.filter((r) => matches(r, where)),
        ),
        create: jest.fn(async ({ data }: { data: Row }) => {
          const row = {
            ...data,
            id: `sub-${++seq}`,
            submitted_at: new Date(seq),
          };
          submissions.push(row);
          return row;
        }),
      },
    };
    const prisma = {
      ...tables,
      $transaction: jest.fn(async (fn: (tx: typeof tables) => unknown) =>
        fn(tables),
      ),
    } as unknown as PrismaService;
    return { prisma, entries, submissions, rollCalls };
  }

  it('BP-BOARDING-ROLL-CALL-AC-001: Roll call: unmarked learners never default to present or misconduct', async () => {
    const f = fake();
    const opened = await openRollCall(f.prisma, TENANT, SCOPE, HOUSE_PARENT, {
      dormitory_id: DORM,
      roll_date: '2026-11-10',
    } as never);

    // Every learner starts UNMARKED: never present, never misconduct.
    expect(opened.version).toBe(1);
    expect(f.entries.map((e) => [e.student_id, e.status])).toEqual([
      [L1, 'UNMARKED'],
      [L2, 'UNMARKED'],
      [L3, 'UNMARKED'],
    ]);

    // The house parent records observations for two learners only.
    const applied = await submitRollCall(
      f.prisma,
      TENANT,
      SCOPE,
      HOUSE_PARENT,
      opened.id,
      {
        intent_id: 'intent-roll-1',
        base_version: 1,
        entries: [
          { learner_id: L1, status: 'PRESENT_OBSERVED' },
          { learner_id: L2, status: 'NOT_SEEN' },
        ],
      } as never,
    );
    expect(applied).toMatchObject({ version: 2, outcome: 'APPLIED' });
    const byLearner = Object.fromEntries(
      f.entries.map((e) => [e.student_id, e]),
    );
    expect(byLearner[L1]).toMatchObject({
      status: 'PRESENT_OBSERVED',
      marked_by: HOUSE_PARENT,
    });
    expect(byLearner[L2]).toMatchObject({ status: 'NOT_SEEN' });
    // The learner nobody observed stays UNMARKED with no marker.
    expect(byLearner[L3]).toMatchObject({
      status: 'UNMARKED',
      marked_by: null,
      marked_at: null,
    });

    // A submission from the stale version-1 roster is refused and kept.
    const stale = await submitRollCall(
      f.prisma,
      TENANT,
      SCOPE,
      OTHER_PARENT,
      opened.id,
      {
        intent_id: 'intent-roll-2',
        base_version: 1,
        entries: [{ learner_id: L3, status: 'PRESENT_OBSERVED' }],
      } as never,
    ).catch((e: { getResponse(): unknown }) => e);
    expect((stale as { getResponse(): unknown }).getResponse()).toMatchObject({
      code: 'BOARDING.ROLL_CALL.STALE_ROSTER',
      details: { current_version: 2, submitted_version: 1 },
    });
    expect(byLearner[L3].status).toBe('UNMARKED');

    // Both versions remain readable: the current roll and the stale submission.
    const read = await getRollCall(f.prisma, TENANT, SCOPE, opened.id, {});
    expect(read.roll_call.version).toBe(2);
    expect(read.conflicting_submissions).toEqual([
      expect.objectContaining({ base_version: 1, submitted_by: OTHER_PARENT }),
    ]);
    expect(f.submissions.map((s) => s.outcome)).toEqual(['APPLIED', 'STALE']);
  });
});
