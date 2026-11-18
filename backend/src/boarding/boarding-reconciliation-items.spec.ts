import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  decodeReconciliationCursor,
  encodeReconciliationCursor,
  listReconciliationItems,
} from './boarding-reconciliation-items.helper';
import { resolveReconciliationItem } from './boarding-reconciliation-resolve.helper';
import { recordDeparture } from './boarding-exeat-departure.helper';

jest.mock('./boarding-student-lock.helper', () => ({
  lockLiveBoardingStudent: jest.fn(async () => undefined),
}));

/**
 * Behaviour rows US-06.3 / FR-003 (BP-BOARDING-OCCUPANCY-AC-001) and
 * US-06.8 / FR-008 (BP-BOARDING-RETURN-AC-001): GET
 * /boarding/reconciliation-items and POST .../{id}/resolve.
 * In-memory Prisma fake: equality, in, lt, lte, not and null predicates;
 * relation filters are not modelled (the helpers name them explicitly).
 */

type Row = Record<string, unknown>;

function matches(row: Row, where: Row | undefined): boolean {
  return Object.entries(where ?? {}).every(([key, cond]) => {
    if (!(key in row)) return true;
    const value = row[key];
    if (cond === null) return value === null;
    if (cond instanceof Date) return +(value as Date) === +cond;
    if (typeof cond === 'object') {
      const c = cond as Record<string, unknown>;
      if ('in' in c) return (c.in as unknown[]).includes(value);
      if ('lt' in c) return (value as Date) < (c.lt as Date);
      if ('lte' in c) return (value as Date) <= (c.lte as Date);
      if ('not' in c) return value !== c.not;
      return true;
    }
    return value === cond;
  });
}

function sortRows(rows: Row[], orderBy: unknown): Row[] {
  const keys = (
    Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []
  ) as Array<Record<string, 'asc' | 'desc'>>;
  return [...rows].sort((a, b) => {
    for (const entry of keys) {
      const [key, dir] = Object.entries(entry)[0];
      const av = a[key] as number | string | Date;
      const bv = b[key] as number | string | Date;
      if (av < bv) return dir === 'asc' ? -1 : 1;
      if (av > bv) return dir === 'asc' ? 1 : -1;
    }
    return 0;
  });
}

function table(rows: Row[]) {
  const select = (
    args: {
      where?: Row;
      orderBy?: unknown;
      cursor?: { id: string };
      skip?: number;
      take?: number;
    } = {},
  ) => {
    let out = sortRows(
      rows.filter((r) => matches(r, args.where)),
      args.orderBy,
    );
    if (args.cursor) {
      const at = out.findIndex((r) => r.id === args.cursor?.id);
      out = at < 0 ? [] : out.slice(at + (args.skip ?? 0));
    }
    return args.take === undefined ? out : out.slice(0, args.take);
  };
  return {
    rows,
    findMany: jest.fn(async (args?: Parameters<typeof select>[0]) =>
      select(args),
    ),
    findFirst: jest.fn(
      async (args?: Parameters<typeof select>[0]) => select(args)[0] ?? null,
    ),
    count: jest.fn(async (args?: { where?: Row }) => select(args).length),
    create: jest.fn(async ({ data }: { data: Row }) => {
      const row = {
        id: `00000000-0000-4000-8000-${String(rows.length + 100).padStart(12, '0')}`,
        resolved_at: new Date('2026-11-12T08:00:00Z'),
        created_at: new Date('2026-11-12T08:00:00Z'),
        ...data,
      };
      rows.push(row);
      return row;
    }),
    updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
      const hits = rows.filter((r) => matches(r, where));
      hits.forEach((r) => Object.assign(r, data));
      return { count: hits.length };
    }),
    update: jest.fn(),
  };
}

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const DORM = '33333333-3333-4333-8333-333333333333';
const LEARNER = '44444444-4444-4444-8444-444444444444';
const RESOLVER = '55555555-5555-4555-8555-555555555555';
const OBSERVER_A = '66666666-6666-4666-8666-666666666666';
const OBSERVER_B = '77777777-7777-4777-8777-777777777777';
const UNCERTAIN = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const CERTAIN = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa0';
const LEAVE = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
const DISCREPANCY = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
const INTENT = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

function world(
  options: { occupancyGrant?: boolean; welfareRead?: boolean } = {},
) {
  const grant = (staff: string, capability: string) => ({
    id: `grant-${capability}`,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    dormitory_id: DORM,
    staff_user_id: staff,
    capability,
    revoked_at: null,
    granted_at: new Date('2026-01-01T00:00:00Z'),
  });
  const db = {
    boarding_placement_assignments: table(
      options.occupancyGrant === false
        ? []
        : [grant(RESOLVER, 'BOARDING_OCCUPANCY')],
    ),
    boarding_welfare_assignments: table(
      options.welfareRead ? [grant(RESOLVER, 'WELFARE_READ')] : [],
    ),
    dormitories: table([
      { id: DORM, tenant_id: TENANT, organization_id: SCHOOL },
    ]),
    bed_allocations: table([
      {
        id: 'alloc-1',
        tenant_id: TENANT,
        student_id: LEARNER,
        dormitory_id: DORM,
        status: 'occupied',
        created_at: new Date('2026-01-02T00:00:00Z'),
      },
    ]),
    boarding_occupancy_observations: table([
      {
        id: CERTAIN,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
        location: 'Hall A',
        physical_state: 'PRESENT',
        observed_at: new Date('2026-11-10T20:00:00Z'),
        observed_by: OBSERVER_A,
        uncertain: false,
        created_at: new Date('2026-11-10T20:01:00Z'),
      },
      {
        id: UNCERTAIN,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
        location: 'Hall B',
        physical_state: 'PRESENT',
        observed_at: new Date('2026-11-10T19:59:00Z'),
        observed_by: OBSERVER_B,
        uncertain: true,
        created_at: new Date('2026-11-10T20:02:00Z'),
      },
    ]),
    boarding_return_discrepancies: table([]),
    exeat_requests: table([]),
    boarding_departures: table([]),
    boarding_reconciliation_resolutions: table([]),
    audit_logs: table([]),
    students: table([
      { id: LEARNER, tenant_id: TENANT, organization_id: SCHOOL },
    ]),
  };
  const prisma = {
    ...db,
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return { db, prisma: prisma as unknown as PrismaService };
}

function addOverdueLeave(db: ReturnType<typeof world>['db']) {
  db.exeat_requests.rows.push({
    id: LEAVE,
    tenant_id: TENANT,
    student_id: LEARNER,
    status: 'departed',
    leave_end: new Date('2026-11-11T18:00:00Z'),
    sign_out_time: new Date('2026-11-09T08:00:00Z'),
    sign_out_by: OBSERVER_A,
    sign_in_time: null,
    sign_in_by: null,
    students: { organization_id: SCHOOL },
  });
  db.boarding_departures.rows.push({
    id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    exeat_id: LEAVE,
    intent_id: 'ffffffff-ffff-4fff-8fff-fffffffffff1',
    intent_digest: 'f'.repeat(64),
    departed_at: new Date('2026-11-09T08:00:00Z'),
    recorded_by: OBSERVER_A,
  });
}

const resolveDto = (over: Record<string, unknown> = {}) => ({
  resolution: 'CONFIRMED_PRESENT' as const,
  reason: 'Seen in Hall A by two staff at lights-out',
  base_version: 0,
  intent_id: INTENT,
  ...over,
});

describe('BPA-BOARDING US-06.3 FR-003 reconciliation of uncertain occupancy', () => {
  it('BP-BOARDING-OCCUPANCY-AC-001: an uncertain observation is listed with both observations and the closed resolution options', async () => {
    const { prisma } = world();
    const page = await listReconciliationItems(
      prisma,
      TENANT,
      RESOLVER,
      {},
      SCOPE,
    );
    expect(page.data).toHaveLength(1);
    const [item] = page.data;
    expect(item.kind).toBe('UNCERTAIN_OCCUPANCY');
    expect(item.version).toBe(0);
    expect(item.observations.map((o) => o.observation_id)).toEqual([
      UNCERTAIN,
      CERTAIN,
    ]);
    expect(item.resolution_options).toEqual([
      'CONFIRMED_PRESENT',
      'CONFIRMED_ELSEWHERE_BY_PROCEDURE',
      'ESCALATED_TO_PHYSICAL_PROCEDURE',
    ]);
    expect(page.meta).toEqual({ limit: 25, hasMore: false, nextCursor: null });
  });

  it('BP-BOARDING-OCCUPANCY-AC-001: a role label without a dormitory grant lists nothing (deny by default)', async () => {
    const { prisma } = world({ occupancyGrant: false });
    const page = await listReconciliationItems(
      prisma,
      TENANT,
      RESOLVER,
      {},
      SCOPE,
    );
    expect(page.data).toEqual([]);
    await expect(
      listReconciliationItems(
        prisma,
        TENANT,
        RESOLVER,
        { dormitory_id: DORM },
        SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BP-BOARDING-OCCUPANCY-AC-001: a malformed cursor is 400 and a valid cursor round-trips', async () => {
    const { prisma } = world();
    await expect(
      listReconciliationItems(
        prisma,
        TENANT,
        RESOLVER,
        { after: 'not-a-cursor' },
        SCOPE,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      listReconciliationItems(prisma, TENANT, RESOLVER, { limit: 101 }, SCOPE),
    ).rejects.toBeInstanceOf(BadRequestException);
    const cursor = encodeReconciliationCursor({
      source: 'RETURN_DISCREPANCY',
      id: DISCREPANCY,
      exclusive: true,
    });
    expect(decodeReconciliationCursor(cursor)).toEqual({
      source: 'RETURN_DISCREPANCY',
      id: DISCREPANCY,
      exclusive: true,
    });
  });

  it('BP-BOARDING-OCCUPANCY-AC-001: resolving appends one fact with its audit fact and never edits an observation', async () => {
    const { prisma, db } = world();
    const fact = await resolveReconciliationItem(
      prisma,
      TENANT,
      RESOLVER,
      UNCERTAIN,
      resolveDto(),
      SCOPE,
    );
    expect(fact).toMatchObject({
      item_id: UNCERTAIN,
      version: 1,
      closes_item: true,
    });
    expect(db.boarding_reconciliation_resolutions.rows).toHaveLength(1);
    expect(db.audit_logs.create).toHaveBeenCalledTimes(1);
    const audit = db.audit_logs.create.mock.calls[0][0].data as Row;
    expect(JSON.stringify(audit)).not.toContain('lights-out');
    expect(
      db.boarding_occupancy_observations.updateMany,
    ).not.toHaveBeenCalled();
    expect(db.boarding_occupancy_observations.update).not.toHaveBeenCalled();
    const page = await listReconciliationItems(
      prisma,
      TENANT,
      RESOLVER,
      {},
      SCOPE,
    );
    expect(page.data).toEqual([]);
  });

  it('BP-BOARDING-OCCUPANCY-AC-001: a stale base_version is 409 STALE_VERSION and writes nothing', async () => {
    const { prisma, db } = world();
    const error = await resolveReconciliationItem(
      prisma,
      TENANT,
      RESOLVER,
      UNCERTAIN,
      resolveDto({ base_version: 3 }),
      SCOPE,
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.BOARDING_RECONCILIATION_STALE_VERSION,
    );
    expect((error as DomainException).getStatus()).toBe(409);
    expect(db.boarding_reconciliation_resolutions.rows).toHaveLength(0);
  });

  it('BP-BOARDING-OCCUPANCY-AC-001: the same intent replays; the same intent with another payload is refused', async () => {
    const { prisma, db } = world();
    const first = await resolveReconciliationItem(
      prisma,
      TENANT,
      RESOLVER,
      UNCERTAIN,
      resolveDto(),
      SCOPE,
    );
    const replay = await resolveReconciliationItem(
      prisma,
      TENANT,
      RESOLVER,
      UNCERTAIN,
      resolveDto(),
      SCOPE,
    );
    expect(replay).toEqual(first);
    expect(db.boarding_reconciliation_resolutions.rows).toHaveLength(1);
    const error = await resolveReconciliationItem(
      prisma,
      TENANT,
      RESOLVER,
      UNCERTAIN,
      resolveDto({ reason: 'other' }),
      SCOPE,
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('BP-BOARDING-OCCUPANCY-AC-001: escalation keeps the item listed at the next version', async () => {
    const { prisma } = world();
    await resolveReconciliationItem(
      prisma,
      TENANT,
      RESOLVER,
      UNCERTAIN,
      resolveDto({ resolution: 'ESCALATED_TO_PHYSICAL_PROCEDURE' }),
      SCOPE,
    );
    const page = await listReconciliationItems(
      prisma,
      TENANT,
      RESOLVER,
      {},
      SCOPE,
    );
    expect(page.data[0]).toMatchObject({ status: 'ESCALATED', version: 1 });
    // Without WELFARE_READ the free-text reason is withheld.
    expect(page.data[0].latest_resolution?.reason).toBeNull();
  });

  it('BP-BOARDING-OCCUPANCY-AC-001: the reason is shown only with the welfare-read capability', async () => {
    const { prisma } = world({ welfareRead: true });
    await resolveReconciliationItem(
      prisma,
      TENANT,
      RESOLVER,
      UNCERTAIN,
      resolveDto({ resolution: 'ESCALATED_TO_PHYSICAL_PROCEDURE' }),
      SCOPE,
    );
    const page = await listReconciliationItems(
      prisma,
      TENANT,
      RESOLVER,
      {},
      SCOPE,
    );
    expect(page.data[0].latest_resolution?.reason).toContain('lights-out');
  });

  it('BP-BOARDING-OCCUPANCY-AC-001: an actor who recorded either observation cannot resolve; no grant is 404', async () => {
    const { prisma } = world();
    const conflicted = world();
    conflicted.db.boarding_placement_assignments.rows[0].staff_user_id =
      OBSERVER_B;
    const error = await resolveReconciliationItem(
      conflicted.prisma,
      TENANT,
      OBSERVER_B,
      UNCERTAIN,
      resolveDto(),
      SCOPE,
    ).catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.BOARDING_RECONCILIATION_CONFLICTED_RESOLVER,
    );
    const denied = world({ occupancyGrant: false, welfareRead: true });
    await expect(
      resolveReconciliationItem(
        denied.prisma,
        TENANT,
        RESOLVER,
        UNCERTAIN,
        resolveDto(),
        SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      resolveReconciliationItem(
        prisma,
        TENANT,
        RESOLVER,
        UNCERTAIN,
        resolveDto(),
        {
          tenantWide: false,
          organizationIds: ['99999999-9999-4999-8999-999999999999'],
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('BPA-BOARDING US-06.8 FR-008 reconciliation of returns', () => {
  it('BP-BOARDING-RETURN-AC-001: an overdue return is "not arrived" (unknown), never an observed arrival or absence', async () => {
    const { prisma, db } = world();
    db.boarding_occupancy_observations.rows.length = 0;
    addOverdueLeave(db);
    const page = await listReconciliationItems(
      prisma,
      TENANT,
      RESOLVER,
      {},
      SCOPE,
    );
    expect(page.data).toHaveLength(1);
    const [item] = page.data;
    expect(item.kind).toBe('RETURN_OVERDUE');
    expect(item.expected_return_at).toEqual(new Date('2026-11-11T18:00:00Z'));
    expect(item.observations[1]).toMatchObject({
      kind: 'RETURN',
      status: 'NOT_RECORDED',
      observed_at: null,
      physical_state: null,
    });
    expect(JSON.stringify(item)).not.toMatch(
      /ABSENT|AWOL|absent without leave/i,
    );
  });

  it('BP-BOARDING-RETURN-AC-001: closing a return discrepancy marks it resolved and closes no leave, incident or health workflow', async () => {
    const { prisma, db } = world();
    db.boarding_occupancy_observations.rows.length = 0;
    addOverdueLeave(db);
    db.exeat_requests.rows[0].status = 'returned';
    db.exeat_requests.rows[0].sign_in_time = new Date('2026-11-11T19:00:00Z');
    db.exeat_requests.rows[0].sign_in_by = OBSERVER_A;
    db.boarding_return_discrepancies.rows.push({
      id: DISCREPANCY,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      exeat_id: LEAVE,
      kind: 'DUPLICATE_RETURN',
      observed_at: new Date('2026-11-11T19:05:00Z'),
      recorded_by: OBSERVER_B,
      status: 'open',
      created_at: new Date('2026-11-11T19:05:01Z'),
    });
    const listed = await listReconciliationItems(
      prisma,
      TENANT,
      RESOLVER,
      {},
      SCOPE,
    );
    expect(listed.data.map((i) => i.kind)).toEqual(['RETURN_DISCREPANCY']);
    await resolveReconciliationItem(
      prisma,
      TENANT,
      RESOLVER,
      DISCREPANCY,
      resolveDto({ resolution: 'CONFIRMED_ELSEWHERE_BY_PROCEDURE' }),
      SCOPE,
    );
    expect(db.boarding_return_discrepancies.rows[0].status).toBe('resolved');
    expect(db.exeat_requests.updateMany).not.toHaveBeenCalled();
    expect(db.exeat_requests.update).not.toHaveBeenCalled();
    const after = await listReconciliationItems(
      prisma,
      TENANT,
      RESOLVER,
      {},
      SCOPE,
    );
    expect(after.data).toEqual([]);
  });

  it('BP-BOARDING-RETURN-AC-001: a departure recorded after the return is refused and retained for reconciliation once', async () => {
    const { prisma, db } = world();
    addOverdueLeave(db);
    db.exeat_requests.rows[0].status = 'returned';
    const input = {
      intent_id: INTENT,
      departed_at: '2026-11-12T07:00:00Z',
      recipient_name: 'Recipient',
      recipient_relationship: 'Guardian',
    };
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const error = await recordDeparture(
        prisma,
        LEAVE,
        TENANT,
        OBSERVER_A,
        input,
        SCOPE,
      ).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'TRANSITION_OUT_OF_ORDER',
      });
    }
    expect(db.boarding_return_discrepancies.rows).toHaveLength(1);
    expect(db.boarding_return_discrepancies.rows[0]).toMatchObject({
      kind: 'DEPARTURE_AFTER_RETURN',
      exeat_id: LEAVE,
      organization_id: SCHOOL,
    });
  });
});

describe('BPA-BOARDING reconciliation leave/departure reads carry an exact take', () => {
  const LEAVE2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';

  it('takes leaveIds.length on both reads (N=2) and still returns every item', async () => {
    const { prisma, db } = world();
    db.boarding_occupancy_observations.rows.length = 0;
    addOverdueLeave(db);
    db.exeat_requests.rows.push({
      ...db.exeat_requests.rows[0],
      id: LEAVE2,
    });
    db.boarding_departures.rows.push({
      ...db.boarding_departures.rows[0],
      id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2',
      exeat_id: LEAVE2,
    });
    const page = await listReconciliationItems(
      prisma,
      TENANT,
      RESOLVER,
      {},
      SCOPE,
    );
    expect(page.data.map((i) => i.leave_id).sort()).toEqual([LEAVE, LEAVE2]);
    const byIds = (calls: Array<[unknown]>) =>
      calls
        .map(([a]) => a as { where: Row; take?: number })
        .filter((a) => {
          const w = a.where as { id?: unknown; exeat_id?: unknown };
          return (
            (w.id !== undefined && typeof w.id === 'object') ||
            (w.exeat_id !== undefined && typeof w.exeat_id === 'object')
          );
        });
    const leaveReads = byIds(db.exeat_requests.findMany.mock.calls as never);
    const departureReads = byIds(
      db.boarding_departures.findMany.mock.calls as never,
    );
    expect(leaveReads).toHaveLength(1);
    expect(departureReads).toHaveLength(1);
    expect(leaveReads[0].take).toBe(2);
    expect(departureReads[0].take).toBe(2);
  });
});
