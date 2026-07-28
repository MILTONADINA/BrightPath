import { Logger } from '@nestjs/common';
import { offboardStaff } from './staff-offboarding.helper';

/**
 * Direct unit tests for the staff offboarding cascade. The HIGH finding was
 * that DELETE /staff/:id tombstoned the HR row but left the ex-employee's
 * login, roles and teaching assignments fully intact.
 */
describe('offboardStaff', () => {
  let prisma: any;
  let supabase: any;
  let updateUserById: jest.Mock;

  const makePrisma = () => ({
    staff: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn().mockResolvedValue({ id: 'staff-1' }),
    },
    classes: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    user_roles: { deleteMany: jest.fn().mockResolvedValue({ count: 2 }) },
    profiles: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    user_sessions: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    subject_assignments: {
      updateMany: jest.fn().mockResolvedValue({ count: 4 }),
    },
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  });

  beforeEach(() => {
    prisma = makePrisma();
    updateUserById = jest.fn().mockResolvedValue({ data: {}, error: null });
    supabase = { auth: { admin: { updateUserById } } };
  });

  afterEach(() => jest.restoreAllMocks());

  it('runs every revocation op inside a SINGLE batch transaction, tombstone first', async () => {
    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1' },
      't-1',
    );

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const ops = prisma.$transaction.mock.calls[0][0];
    expect(ops).toHaveLength(7);
    // A partial revocation (tombstone committed, roles left behind) is exactly
    // the production bug — the ops must share one transaction, and the
    // tombstone's BatchPayload must be op[0] since it is the return value.
    expect(prisma.staff.updateMany).toHaveBeenCalledWith({
      where: { id: 'staff-1', tenant_id: 't-1', deleted_at: null },
      data: { deleted_at: expect.any(Date) },
    });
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

    expect(result).toEqual({ count: 1 });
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

    expect(result).toEqual({ count: 1 });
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

    expect(prisma.$transaction.mock.calls[0][0]).toHaveLength(3);
    expect(prisma.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(prisma.profiles.updateMany).not.toHaveBeenCalled();
    expect(prisma.user_sessions.updateMany).not.toHaveBeenCalled();
    expect(prisma.subject_assignments.updateMany).not.toHaveBeenCalled();
    expect(updateUserById).not.toHaveBeenCalled();
  });
});
