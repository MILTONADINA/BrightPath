import { NotFoundException } from '@nestjs/common';
import { lockAcademicParent } from '../academic/academic-parent-lock';
import {
  LIVE_CASCADE_CHILDREN,
  LIVE_CASCADE_PARENT_COLUMN,
  countLiveCascadeChildren,
} from '../academic/live-cascade-children.helper';
import { deleteSubjectSafely } from '../academic/subject-delete-guard.helper';
import {
  CASCADE_DESCENDANTS,
  assertNoCascadeWipe,
  cascadeExposure,
} from '../backup/backup-restore-guard.helper';
import { lockRestoreParents } from '../backup/backup-restore-lock.helper';
import { reapExpiredThrottleRows } from '../cache/postgres-throttler.queries';
import { paymentExportGeneration } from '../finance/payments-export-generation.helper';
import { addAuthorizedEventAttendees } from '../misc/misc-event-subresource-authz.helper';
import { mergeJsonbColumn } from './jsonb-merge.util';
import { assertSafeIdentifier } from './safe-sql-identifier.helper';

// INV-SEC-033: each raw-SQL call site below must consult the shared guard with
// its closed allow-list. Reverting a site to a bare interpolation (or dropping
// the allow-list) makes the matching spec fail.
jest.mock('./safe-sql-identifier.helper', () => {
  const actual = jest.requireActual<
    typeof import('./safe-sql-identifier.helper')
  >('./safe-sql-identifier.helper');
  return {
    ...actual,
    assertSafeIdentifier: jest.fn(actual.assertSafeIdentifier),
  };
});

const guard = jest.mocked(assertSafeIdentifier);
const REFUSED = /refusing to build SQL with an unsafe/;
const TENANT = '11111111-1111-4111-8111-111111111111';
const ROW = '22222222-2222-4222-8222-222222222222';

/** Make the next call for `what` refuse, as for a hostile identifier. */
function refuseFor(what: string): void {
  const real = guard.getMockImplementation();
  guard.mockImplementation((name: unknown, label: string, options) => {
    if (label === what) {
      throw new Error(`refusing to build SQL with an unsafe ${label}`);
    }
    return real ? real(name, label, options) : String(name);
  });
}

const allowedOf = (what: string): readonly string[] | undefined =>
  guard.mock.calls.find(([, label]) => label === what)?.[2]?.allowed;

describe('raw SQL call sites pass a closed allow-list to the guard', () => {
  beforeEach(() => {
    guard.mockClear();
  });

  afterEach(() => {
    guard.mockReset();
    guard.mockImplementation(
      jest.requireActual<typeof import('./safe-sql-identifier.helper')>(
        './safe-sql-identifier.helper',
      ).assertSafeIdentifier,
    );
  });

  it('throttler reaper guards both tables against the closed pair', async () => {
    const prisma = { $executeRaw: jest.fn().mockResolvedValue(0) };
    const logger = { warn: jest.fn() };
    await reapExpiredThrottleRows(prisma as never, logger as never);
    expect(allowedOf('throttler table')).toEqual([
      'rate_limit',
      'idempotency_keys',
    ]);
    const tables = guard.mock.calls
      .filter(([, label]) => label === 'throttler table')
      .map(([name]) => name);
    expect(tables).toEqual(
      expect.arrayContaining(['rate_limit', 'idempotency_keys']),
    );
  });

  it('throttler reaper issues no DELETE when the guard refuses', async () => {
    refuseFor('throttler table');
    const prisma = { $executeRaw: jest.fn() };
    const logger = { warn: jest.fn() };
    await reapExpiredThrottleRows(prisma as never, logger as never);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalled();
  });

  it('payment export guards alias and column, including the ORDER BY column', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { generation: 'a', poisoned_invoice_relation: false },
        ]),
    };
    await paymentExportGeneration(tx as never, {
      tenantId: TENANT,
      actorScope: undefined,
      paymentDate: { gte: new Date('2026-01-01T00:00:00Z') },
    });
    expect(allowedOf('payment alias')).toEqual(['p', 'integrity_base_payment']);
    expect(allowedOf('payment column')).toEqual(['payment_date', 'created_at']);
    const columns = guard.mock.calls
      .filter(([, label]) => label === 'payment column')
      .map(([name]) => name);
    // two WHERE bounds (p and integrity_base_payment) plus the ORDER BY.
    expect(
      columns.filter((c) => c === 'payment_date').length,
    ).toBeGreaterThanOrEqual(3);
    const sql = tx.$queryRaw.mock.calls[0][0].strings.join('?');
    expect(sql).not.toMatch(/ORDER BY \$\{/);
  });

  it('payment export issues no query when the guard refuses', async () => {
    refuseFor('payment column');
    const tx = { $queryRaw: jest.fn() };
    await expect(
      paymentExportGeneration(tx as never, {
        tenantId: TENANT,
        actorScope: undefined,
      }),
    ).rejects.toThrow(REFUSED);
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('subject delete guards each dependent table against the closed list', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: ROW }])
        .mockResolvedValueOnce([{ total: 0 }]),
      subjects: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const prisma = { $transaction: jest.fn((fn) => fn(tx)) };
    await deleteSubjectSafely(prisma as never, ROW, TENANT);
    const allowed = allowedOf('subject dependent table');
    expect(allowed).toContain('timetable_entries');
    expect(
      guard.mock.calls.filter(([, l]) => l === 'subject dependent table')
        .length,
    ).toBe(allowed?.length);
  });

  it('subject delete counts nothing and deletes nothing when the guard refuses', async () => {
    refuseFor('subject dependent table');
    const tx = {
      $queryRaw: jest.fn().mockResolvedValueOnce([{ id: ROW }]),
      subjects: { deleteMany: jest.fn() },
    };
    const prisma = { $transaction: jest.fn((fn) => fn(tx)) };
    await expect(
      deleteSubjectSafely(prisma as never, ROW, TENANT),
    ).rejects.toThrow(REFUSED);
    expect(tx.subjects.deleteMany).not.toHaveBeenCalled();
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('live cascade count guards child table and fk column against the registry', async () => {
    const [parent] = Object.keys(LIVE_CASCADE_PARENT_COLUMN);
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };
    await countLiveCascadeChildren(
      tx,
      parent,
      LIVE_CASCADE_PARENT_COLUMN[parent],
      ROW,
      TENANT,
    ).catch(() => undefined);
    expect(new Set(allowedOf('table'))).toEqual(
      new Set(
        Object.values(LIVE_CASCADE_CHILDREN)
          .flat()
          .map((c) => c.table),
      ),
    );
    expect(allowedOf('column')).toContain('subject_id');
  });

  it('live cascade count issues no query when the guard refuses', async () => {
    refuseFor('table');
    const [parent] = Object.keys(LIVE_CASCADE_PARENT_COLUMN);
    const tx = { $queryRaw: jest.fn() };
    await expect(
      countLiveCascadeChildren(
        tx,
        parent,
        LIVE_CASCADE_PARENT_COLUMN[parent],
        ROW,
        TENANT,
      ),
    ).rejects.toThrow(REFUSED);
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('event parent lock guards its mode against UPDATE/SHARE only', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };
    const prisma = { $transaction: jest.fn((fn) => fn(tx)) };
    await expect(
      addAuthorizedEventAttendees(prisma as never, TENANT, ROW, ROW, {
        attendees: [],
      } as never),
    ).rejects.toThrow(NotFoundException);
    expect(guard).toHaveBeenCalledWith(
      'UPDATE',
      'row lock mode',
      expect.objectContaining({ allowed: ['UPDATE', 'SHARE'] }),
    );
  });

  it('event parent lock issues no query when the guard refuses', async () => {
    refuseFor('row lock mode');
    const tx = { $queryRaw: jest.fn() };
    const prisma = { $transaction: jest.fn((fn) => fn(tx)) };
    await expect(
      addAuthorizedEventAttendees(prisma as never, TENANT, ROW, ROW, {
        attendees: [],
      } as never),
    ).rejects.toThrow(REFUSED);
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('restore count guards the qualified table against the count-table map', async () => {
    const client = { $queryRaw: jest.fn().mockResolvedValue([{ count: 0 }]) };
    await assertNoCascadeWipe(client, TENANT, ['subjects'], new Set()).catch(
      () => undefined,
    );
    expect(allowedOf('restore count table')).toContain(
      'public.discussion_forums',
    );
    expect(guard).toHaveBeenCalledWith(
      'public.discussion_forums',
      'restore count table',
      expect.objectContaining({ qualified: true }),
    );
  });

  it('restore count fails closed (unverifiable) when the guard refuses', async () => {
    refuseFor('restore count table');
    const client = { $queryRaw: jest.fn() };
    await expect(
      assertNoCascadeWipe(client, TENANT, ['subjects'], new Set()),
    ).rejects.toThrow(/could not verify/);
    expect(client.$queryRaw).not.toHaveBeenCalled();
  });

  it('academic parent lock guards its table against the labelled parents', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: ROW }]) };
    await lockAcademicParent(tx as never, 'courses', ROW, TENANT);
    expect(allowedOf('academic parent table')).toEqual(
      expect.arrayContaining(['courses', 'programs']),
    );
  });

  it('restore lock passes the lockable map as its allow-list', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };
    await lockRestoreParents(tx, TENANT, ['terms']);
    expect(allowedOf('restore lock table')).toEqual(
      expect.arrayContaining(['public.terms', 'public.subjects']),
    );
  });
});

describe('prototype-chain keys are absent, not inherited', () => {
  const KEYS = ['constructor', '__proto__', 'toString', 'hasOwnProperty'];

  it.each(KEYS)(
    'lockRestoreParents answers %s with BadRequest, not a generic error',
    async (key) => {
      const tx = { $queryRaw: jest.fn() };
      await expect(lockRestoreParents(tx, TENANT, [key])).rejects.toMatchObject(
        {
          status: 400,
          message: expect.stringContaining('not a lockable restore target'),
        },
      );
      expect(tx.$queryRaw).not.toHaveBeenCalled();
    },
  );

  it.each(KEYS)(
    'mergeJsonbColumn rejects %s as an illegal target',
    async (key) => {
      const prisma = { $executeRaw: jest.fn() };
      await expect(
        mergeJsonbColumn(prisma, {
          table: key,
          column: 'settings',
          id: ROW,
          tenantId: TENANT,
          patch: {},
        }),
      ).rejects.toThrow(/Illegal jsonb merge target/);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    },
  );

  it.each(KEYS)(
    'cascadeExposure treats %s as a parent with no children',
    (key) => {
      expect(cascadeExposure([key], new Set())).toEqual([]);
    },
  );

  it.each(KEYS)(
    'rawTenantCount treats %s as no count table: unverifiable, no query',
    async (key) => {
      // A descendant named like an Object.prototype member reaches rawTenantCount
      // (the client has no delegate of that name); it must read as absent.
      const parent = 'zz_proto_parent';
      CASCADE_DESCENDANTS[parent] = [key];
      try {
        const client = { $queryRaw: jest.fn() };
        await expect(
          assertNoCascadeWipe(client, TENANT, [parent], new Set()),
        ).rejects.toMatchObject({
          status: 400,
          message: expect.stringContaining('could not verify'),
        });
        expect(client.$queryRaw).not.toHaveBeenCalled();
      } finally {
        delete CASCADE_DESCENDANTS[parent];
      }
    },
  );

  it.each(KEYS)(
    'countLiveCascadeChildren refuses %s as an unknown parent',
    async (key) => {
      const tx = { $queryRaw: jest.fn() };
      await expect(
        countLiveCascadeChildren(tx, key, 'id', ROW, TENANT),
      ).rejects.toThrow(/no derived cascade map/);
      expect(tx.$queryRaw).not.toHaveBeenCalled();
    },
  );
});
