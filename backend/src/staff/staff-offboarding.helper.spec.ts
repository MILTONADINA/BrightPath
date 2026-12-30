import { ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { offboardStaff as offboardStaffWithActor } from './staff-offboarding.helper';
import { noCanonicalGrants } from './no-canonical-grants.spec-helper';

function offboardStaff(
  prisma: Parameters<typeof offboardStaffWithActor>[0],
  supabase: Parameters<typeof offboardStaffWithActor>[1],
  staff: Parameters<typeof offboardStaffWithActor>[2],
  tenantId: Parameters<typeof offboardStaffWithActor>[3],
) {
  return offboardStaffWithActor(
    prisma,
    supabase,
    { organization_id: 'school-1', ...staff },
    tenantId,
    'tenant-admin',
  );
}

/**
 * Direct unit tests for the staff offboarding cascade. The HIGH finding was
 * that DELETE /staff/:id tombstoned the HR row but left the ex-employee's
 * login, roles and teaching assignments fully intact.
 */
describe('offboardStaff', () => {
  let prisma: any;
  let supabase: any;
  let updateUserById: jest.Mock;

  const makePrisma = () => {
    const client: any = {
      staff: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({ id: 'staff-1' }),
      },
      classes: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      dormitories: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
        groupBy: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
        count: jest.fn().mockResolvedValue(0),
      },
      profiles: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      user_sessions: {
        updateMany: jest
          .fn()
          .mockImplementation(({ where }: any) =>
            Promise.resolve({ count: where.session_token ? 0 : 1 }),
          ),
        create: jest.fn().mockResolvedValue({}),
      },
      subject_assignments: {
        updateMany: jest.fn().mockResolvedValue({ count: 4 }),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { target_is_owner: false, owner_would_remain: true },
        ]),
    };
    client.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
      work(client),
    );
    return noCanonicalGrants(client);
  };

  beforeEach(() => {
    prisma = makePrisma();
    updateUserById = jest.fn().mockResolvedValue({ data: {}, error: null });
    supabase = { auth: { admin: { updateUserById } } };
  });

  afterEach(() => jest.restoreAllMocks());

  it('runs every revocation op inside one serializable transaction', async () => {
    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1' },
      't-1',
    );

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction.mock.calls[0][0]).toEqual(expect.any(Function));
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({
      isolationLevel: 'Serializable',
    });
    // One owner-continuity lock, the person's duty lock and write fence
    // (feature-30 FR-019/FR-037), the ADR-012 F18 custody rows of the ended
    // native-bound sessions (an identity-wide end writes one tenant-bound
    // statement and one tenant-less statement), and one session-cutoff lock.
    // No school is held: the leaver has no grant.
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(6);
    const sent = prisma.$executeRaw.mock.calls.map((call: any[]) =>
      String(call[0]?.sql ?? call[0].join('?'))
        .replace(/\s+/g, ' ')
        .trim(),
    );
    expect(sent).toEqual([
      expect.stringContaining("hashtext('brightpath-owner-continuity')"),
      'SELECT pg_advisory_xact_lock(hashtextextended(?, 0))',
      expect.stringContaining('INSERT INTO public.access_write_fences AS f'),
      expect.stringContaining(
        'INSERT INTO public.native_session_custody_events',
      ),
      expect.stringContaining(
        'INSERT INTO public.native_session_custody_unscoped_events',
      ),
      expect.stringContaining("hashtext('brightpath-user-session')"),
    ]);
    expect(prisma.$executeRaw.mock.calls[1][0].values).toEqual([
      'access-duty:t-1:user-1',
    ]);
    expect(prisma.$executeRaw.mock.calls[2][0].values).toEqual([
      't-1',
      'person',
      'user-1',
    ]);
    expect(
      prisma.$executeRaw.mock.calls.filter(([sql]: [{ sql: string }]) =>
        String(sql.sql).includes('native_session_custody_events'),
      ),
    ).toHaveLength(1);
    expect(
      prisma.$executeRaw.mock.calls.filter(([sql]: [{ sql: string }]) =>
        String(sql.sql).includes('native_session_custody_unscoped_events'),
      ),
    ).toHaveLength(1);
    // Owner-continuity read, the FR-019 canonical survivor read, and the
    // feature 42 BFF revocation probe (this double answers "not installed").
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(3);
    expect(prisma.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.staff.updateMany.mock.invocationCallOrder[0],
    );
    // A partial revocation (tombstone committed, roles left behind) is the
    // production bug, so every database mutation uses the callback client.
    expect(prisma.staff.updateMany).toHaveBeenCalledWith({
      where: { id: 'staff-1', tenant_id: 't-1', deleted_at: null },
      data: { deleted_at: expect.any(Date) },
    });
    expect(prisma.user_roles.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.profiles.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.user_sessions.updateMany).toHaveBeenCalledTimes(2);
    expect(prisma.user_sessions.create).toHaveBeenCalledTimes(1);
    expect(prisma.subject_assignments.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.dormitories.updateMany).toHaveBeenCalledTimes(2);
  });

  it('clears both stale dormitory warden references inside the revocation transaction', async () => {
    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1' },
      't-1',
    );
    expect(prisma.dormitories.updateMany).toHaveBeenNthCalledWith(1, {
      where: { tenant_id: 't-1', warden_id: 'staff-1' },
      data: { warden_id: null, updated_at: expect.any(Date) },
    });
    expect(prisma.dormitories.updateMany).toHaveBeenNthCalledWith(2, {
      where: { tenant_id: 't-1', assistant_warden_id: 'staff-1' },
      data: { assistant_warden_id: null, updated_at: expect.any(Date) },
    });
  });

  it('rejects offboarding the final tenant owner before any mutation', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { target_is_owner: true, owner_would_remain: false },
    ]);

    await expect(
      offboardStaff(
        prisma,
        supabase,
        { id: 'staff-1', user_id: 'owner-1' },
        't-1',
      ),
    ).rejects.toThrow('Assign another owner');
    expect(prisma.staff.updateMany).not.toHaveBeenCalled();
    expect(prisma.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it('refuses to report an exit done when the staff record names no school', async () => {
    await expect(
      offboardStaff(
        prisma,
        supabase,
        { id: 'staff-1', user_id: 'user-1', organization_id: null },
        't-1',
      ),
    ).rejects.toThrow('Cannot determine which school');
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it('deletes ONLY this tenant’s user_roles (a user may hold roles elsewhere)', async () => {
    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1' },
      't-1',
    );

    expect(prisma.user_roles.deleteMany).toHaveBeenCalledWith({
      where: { user_id: 'user-1', tenant_id: 't-1' },
    });
  });

  it('keeps a shared identity active and revokes only this tenant sessions when another role remains', async () => {
    prisma.user_roles.count.mockResolvedValue(1);

    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1' },
      't-1',
    );

    expect(prisma.profiles.updateMany).not.toHaveBeenCalled();
    expect(prisma.user_sessions.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        user_id: 'user-1',
        tenant_id: 't-1',
        is_active: true,
      }),
      data: expect.objectContaining({
        is_active: false,
        ended_at: expect.any(Date),
        updated_at: expect.any(Date),
      }),
    });
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it("archives the profile with a status SupabaseStrategy actually treats as disabled (not 'inactive')", async () => {
    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1' },
      't-1',
    );

    const arg = prisma.profiles.updateMany.mock.calls[0][0];
    // DISABLED_STATUSES in src/auth/supabase.strategy.ts.
    expect(['suspended', 'archived', 'disabled']).toContain(arg.data.status);
    expect(arg.data.status).toBe('archived');
    // Deliberately NOT filtered by profiles.tenant_id: that column is nullable,
    // and a null there would make the archive silently match zero rows.
    expect(arg.where).toEqual({ id: 'user-1' });
  });

  it('propagates a transaction failure instead of reporting a successful offboarding', async () => {
    prisma.$transaction.mockRejectedValue(new Error('deadlock'));

    await expect(
      offboardStaff(
        prisma,
        supabase,
        { id: 'staff-1', user_id: 'user-1' },
        't-1',
      ),
    ).rejects.toThrow('deadlock');
    // No auth ban on a rolled-back revocation.
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it('retries a serializable write conflict without running the auth ban twice', async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError('conflict', {
      code: 'P2034',
      clientVersion: 'test',
    });
    const runTransaction = prisma.$transaction.getMockImplementation();
    prisma.$transaction
      .mockRejectedValueOnce(conflict)
      .mockImplementation(runTransaction);

    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1' },
      't-1',
    );

    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(updateUserById).toHaveBeenCalledTimes(1);
  });

  it('maps persistent serializable contention to a retryable conflict', async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError('conflict', {
      code: 'P2034',
      clientVersion: 'test',
    });
    prisma.$transaction.mockRejectedValue(conflict);

    await expect(
      offboardStaff(
        prisma,
        supabase,
        { id: 'staff-1', user_id: 'user-1' },
        't-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).toHaveBeenCalledTimes(3);
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it('logs (never swallows) a supabase-js { error } result from the ban', async () => {
    const logSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    updateUserById.mockResolvedValue({
      data: null,
      error: { message: 'boom' },
    });

    const result = await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1' },
      't-1',
    );

    expect(result).toMatchObject({ count: 1 });
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('boom'));
  });

  it('logs a thrown ban error and still returns the committed tombstone', async () => {
    const logSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    updateUserById.mockRejectedValue(new Error('network'));

    const result = await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1' },
      't-1',
    );

    expect(result).toMatchObject({ count: 1 });
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('network'));
  });

  it('logs the stringified value when a non-Error is thrown by the ban', async () => {
    const logSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    updateUserById.mockRejectedValue('plain-string-failure');

    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1' },
      't-1',
    );

    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('plain-string-failure'),
    );
  });

  it('omits the identity ops (and the ban) when there is no linked user id', async () => {
    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: null },
      't-1',
    );

    expect(prisma.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(prisma.user_roles.count).not.toHaveBeenCalled();
    expect(prisma.profiles.updateMany).not.toHaveBeenCalled();
    expect(prisma.user_sessions.updateMany).not.toHaveBeenCalled();
    expect(prisma.subject_assignments.updateMany).not.toHaveBeenCalled();
    // A staff row without a linked login can still be a warden; offboarding
    // must clear those retained FK references as well.
    expect(prisma.dormitories.updateMany).toHaveBeenCalledTimes(2);
    expect(updateUserById).not.toHaveBeenCalled();
  });
});
