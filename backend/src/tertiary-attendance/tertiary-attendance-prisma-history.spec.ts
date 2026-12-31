import { PrismaTertiaryAttendanceHistory } from './tertiary-attendance-prisma-history.helper';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const pool = new Pool();
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
afterAll(async () => {
  await prisma.$disconnect();
  await pool.end();
});

const scope = { tenantId: 'tenant-1', organizationId: 'school-1' };
const next = {
  sessionId: 'session-1',
  version: 2,
  state: 'corrected' as const,
  supersedesVersion: 1,
  changedBy: 'actor-1',
  reason: 'Correct the session',
  changedAtIso: '2027-02-01T10:00:00.000Z',
};

function fixture() {
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(0),
    // The caller still holds the session's assignment (locked recheck).
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'session-1' }]),
    course_sessions: {
      findFirst: jest.fn().mockResolvedValue({ id: 'session-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    course_session_versions: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => Promise.resolve(data)),
    },
    audit_logs: {
      ...prisma.audit_logs,
      create: jest.fn().mockResolvedValue({}),
    },
  };
  const db = {
    ...tx,
    $transaction: jest.fn(async (run) => run(tx)),
  };
  return { tx, db, store: new PrismaTertiaryAttendanceHistory(db) };
}

describe('Prisma course-session history persistence', () => {
  it('reads history using tenant, leaf-school and session predicates in version order', async () => {
    const f = fixture();
    f.tx.course_session_versions.findMany.mockResolvedValue([
      {
        session_id: 'session-1',
        version: 1,
        state: 'draft',
        supersedes_version: null,
        changed_by: 'actor-1',
        reason: null,
        changed_at: new Date(next.changedAtIso),
      },
    ]);
    expect(await f.store.sessionHistory(scope, 'session-1')).toEqual([
      {
        ...next,
        version: 1,
        state: 'draft',
        supersedesVersion: null,
        reason: null,
      },
    ]);
    expect(f.tx.course_session_versions.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        session_id: 'session-1',
      },
      orderBy: { version: 'asc' },
      take: 1001,
    });
  });

  it('appends a successor and the canonical audit inside the CAS transaction', async () => {
    const f = fixture();
    expect(
      await f.store.appendSessionVersion(scope, 'session-1', next, 1),
    ).toEqual(next);
    expect(f.db.$transaction).toHaveBeenCalledTimes(1);
    expect(f.tx.course_sessions.updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        id: 'session-1',
        lifecycle_version: 1,
      },
      data: { lifecycle_version: 2 },
    });
    expect(f.tx.course_session_versions.create).toHaveBeenCalledWith({
      data: {
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        session_id: 'session-1',
        version: 2,
        state: 'corrected',
        supersedes_version: 1,
        changed_by: 'actor-1',
        reason: 'Correct the session',
        changed_at: new Date(next.changedAtIso),
      },
    });
    expect(f.tx.audit_logs.create).toHaveBeenCalledWith({
      data: {
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        user_id: 'actor-1',
        action: 'tertiary_attendance.session.corrected',
        resource_type: 'course_sessions',
        resource_id: 'session-1',
        changes: { session_id: 'session-1', version: 2, supersedes_version: 1 },
        status: 'success',
      },
    });
  });

  it('returns an exact replay without adding a second audit or moving the head', async () => {
    const f = fixture();
    f.tx.course_session_versions.findFirst.mockResolvedValue({
      session_id: next.sessionId,
      version: next.version,
      state: next.state,
      supersedes_version: next.supersedesVersion,
      changed_by: next.changedBy,
      reason: next.reason,
      changed_at: new Date(next.changedAtIso),
    });
    expect(
      await f.store.appendSessionVersion(scope, 'session-1', next, 1),
    ).toEqual(next);
    expect(f.tx.course_sessions.updateMany).not.toHaveBeenCalled();
    expect(f.tx.course_session_versions.create).not.toHaveBeenCalled();
    expect(f.tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('refuses a reused successor with different semantic content', async () => {
    const f = fixture();
    f.tx.course_session_versions.findFirst.mockResolvedValue({
      session_id: next.sessionId,
      version: next.version,
      state: 'cancelled',
      supersedes_version: next.supersedesVersion,
      changed_by: next.changedBy,
      reason: next.reason,
      changed_at: new Date(next.changedAtIso),
    });
    await expect(
      f.store.appendSessionVersion(scope, 'session-1', next, 1),
    ).rejects.toThrow('Version conflict');
    expect(f.tx.course_sessions.updateMany).not.toHaveBeenCalled();
  });

  it('normalizes equivalent ISO representations when matching a replay', async () => {
    const f = fixture();
    f.tx.course_session_versions.findFirst.mockResolvedValue({
      session_id: next.sessionId,
      version: next.version,
      state: next.state,
      supersedes_version: next.supersedesVersion,
      changed_by: next.changedBy,
      reason: next.reason,
      changed_at: new Date(next.changedAtIso),
    });
    expect(
      await f.store.appendSessionVersion(
        scope,
        'session-1',
        { ...next, changedAtIso: '2027-02-01T13:00:00+03:00' },
        1,
      ),
    ).toEqual(next);
    expect(f.tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it.each([
    { ...next, sessionId: 'other-session' },
    { ...next, version: 3 },
    { ...next, supersedesVersion: null },
    { ...next, reason: null },
    { ...next, reason: '  ' },
    { ...next, changedBy: '' },
    { ...next, changedAtIso: 'invalid' },
  ])(
    'refuses malformed successor before opening a transaction: %j',
    async (invalid) => {
      const f = fixture();
      await expect(
        f.store.appendSessionVersion(scope, 'session-1', invalid, 1),
      ).rejects.toThrow('Version conflict');
      expect(f.db.$transaction).not.toHaveBeenCalled();
    },
  );

  it.each([0, -1, 1.5, Number.NaN])(
    'refuses invalid prior %s',
    async (prior) => {
      const f = fixture();
      await expect(
        f.store.appendSessionVersion(scope, 'session-1', next, prior),
      ).rejects.toThrow('Version conflict');
      expect(f.db.$transaction).not.toHaveBeenCalled();
    },
  );

  it('refuses hidden resources without attempting CAS or writing an audit', async () => {
    const f = fixture();
    f.tx.course_sessions.findFirst.mockResolvedValue(null);
    await expect(
      f.store.appendSessionVersion(scope, 'session-1', next, 1),
    ).rejects.toThrow('Not found');
    expect(f.tx.course_session_versions.findFirst).not.toHaveBeenCalled();
    expect(f.tx.course_sessions.updateMany).not.toHaveBeenCalled();
    expect(f.tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('refuses a lost CAS without appending history or audit', async () => {
    const f = fixture();
    f.tx.course_sessions.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      f.store.appendSessionVersion(scope, 'session-1', next, 1),
    ).rejects.toThrow('Version conflict');
    expect(f.tx.course_session_versions.create).not.toHaveBeenCalled();
    expect(f.tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('re-reads the original result when an identical concurrent successor won the CAS', async () => {
    const f = fixture();
    f.tx.course_sessions.updateMany.mockResolvedValue({ count: 0 });
    f.tx.course_session_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        session_id: next.sessionId,
        version: next.version,
        state: next.state,
        supersedes_version: next.supersedesVersion,
        changed_by: next.changedBy,
        reason: next.reason,
        changed_at: new Date(next.changedAtIso),
      });
    expect(
      await f.store.appendSessionVersion(scope, 'session-1', next, 1),
    ).toEqual(next);
    expect(f.tx.course_session_versions.create).not.toHaveBeenCalled();
    expect(f.tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it.each([
    { tenantId: 'other-tenant', organizationId: scope.organizationId },
    { tenantId: scope.tenantId, organizationId: 'other-school' },
  ])(
    'preserves both scope predicates on every read and the CAS: %j',
    async (foreign) => {
      const f = fixture();
      await f.store.sessionHistory(foreign, 'session-1');
      await f.store.appendSessionVersion(foreign, 'session-1', next, 1);
      const where = {
        tenant_id: foreign.tenantId,
        organization_id: foreign.organizationId,
      };
      expect(f.tx.course_sessions.findFirst).toHaveBeenCalledWith({
        where: { ...where, id: 'session-1' },
        select: { id: true },
      });
      expect(f.tx.course_session_versions.findMany).toHaveBeenCalledWith({
        where: { ...where, session_id: 'session-1' },
        orderBy: { version: 'asc' },
        take: 1001,
      });
      expect(f.tx.course_session_versions.findFirst).toHaveBeenCalledWith({
        where: { ...where, session_id: 'session-1', version: 2 },
      });
      expect(f.tx.course_sessions.updateMany).toHaveBeenCalledWith({
        where: { ...where, id: 'session-1', lifecycle_version: 1 },
        data: { lifecycle_version: 2 },
      });
    },
  );

  it('propagates an audit failure to the transaction owner, never reports success', async () => {
    const f = fixture();
    f.tx.audit_logs.create.mockRejectedValue(new Error('audit unavailable'));
    await expect(
      f.store.appendSessionVersion(scope, 'session-1', next, 1),
    ).rejects.toThrow('audit unavailable');
  });

  it('rejects invalid persisted state instead of casting a free status into authority', async () => {
    const f = fixture();
    f.tx.course_session_versions.findMany.mockResolvedValue([
      {
        session_id: 'session-1',
        version: 1,
        state: 'unexpected',
        supersedes_version: null,
        changed_by: 'actor-1',
        reason: null,
        changed_at: new Date(next.changedAtIso),
      },
    ]);
    await expect(f.store.sessionHistory(scope, 'session-1')).rejects.toThrow(
      'Version conflict',
    );
  });
});

// A read that must be complete to be correct refuses over its ceiling; it never truncates.
const over = (row: object, ceiling: number) =>
  Array.from({ length: ceiling + 1 }, () => row);
describe('session history ceiling', () => {
  it('refuses a session history over the ceiling', async () => {
    const f = fixture();
    f.tx.course_session_versions.findMany.mockResolvedValue(over({}, 1000));
    await expect(
      f.store.sessionHistory(scope, 'session-1'),
    ).rejects.toMatchObject({ code: 'VALIDATION.COLLECTION.TOO_LARGE' });
    expect(f.tx.course_session_versions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 1001 }),
    );
  });
});
