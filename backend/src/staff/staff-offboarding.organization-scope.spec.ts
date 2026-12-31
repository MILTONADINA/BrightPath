import { ForbiddenException } from '@nestjs/common';
import { offboardStaff } from './staff-offboarding.helper';
import { noCanonicalGrants } from './no-canonical-grants.spec-helper';

/**
 * INV-TENANCY-002 — DELETE /staff/:id deletes the target's role rows,
 * terminates employment, revokes sessions and BANS the Supabase auth user. Both
 * sides of the ceiling compared `tenant_id` only, so a school-A admin ran that
 * cascade against a school-B teacher. `staff.organization_id` is NOT NULL, so
 * the school is known exactly.
 */
describe('staff offboarding — organization scope', () => {
  const makePrisma = (
    rowsFor: (
      userId: string,
    ) => { role: string; organization_id?: string | null }[],
  ) => {
    const client: Record<string, unknown> = {
      staff: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({ id: 'staff-1' }),
      },
      classes: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      dormitories: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      user_roles: {
        findMany: jest.fn(async ({ where }: { where: { user_id: string } }) =>
          rowsFor(where.user_id),
        ),
        groupBy: jest.fn(async ({ where }: { where: { user_id: string } }) =>
          rowsFor(where.user_id),
        ),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(0),
      },
      profiles: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      user_sessions: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue({}),
        upsert: jest.fn().mockResolvedValue({}),
      },
      subject_assignments: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { target_is_owner: false, owner_would_remain: true },
        ]),
    };
    client.$transaction = jest.fn(
      (work: (tx: unknown) => unknown) => work(client) as unknown,
    );
    return noCanonicalGrants(client) as never;
  };

  const supabase = {
    auth: {
      admin: { updateUserById: jest.fn().mockResolvedValue({ error: null }) },
    },
  } as never;

  it("refuses a school-A admin offboarding school B's teacher", async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-a'
        ? [{ role: 'admin', organization_id: 'school-a' }]
        : [{ role: 'teacher', organization_id: 'school-b' }],
    );

    await expect(
      offboardStaff(
        prisma,
        supabase,
        { id: 'staff-b', user_id: 'user-b', organization_id: 'school-b' },
        't-1',
        'admin-a',
      ),
    ).rejects.toThrow(ForbiddenException);

    const client = prisma as unknown as {
      user_roles: { deleteMany: jest.Mock };
      staff: { update: jest.Mock };
    };
    expect(client.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(client.staff.update).not.toHaveBeenCalled();
    expect(
      (
        supabase as unknown as {
          auth: { admin: { updateUserById: jest.Mock } };
        }
      ).auth.admin.updateUserById,
    ).not.toHaveBeenCalled();
  });

  it('allows the same-school admin and confines the revocation to that school', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-a'
        ? [{ role: 'admin', organization_id: 'school-a' }]
        : [{ role: 'teacher', organization_id: 'school-a' }],
    );

    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-a', user_id: 'user-a', organization_id: 'school-a' },
      't-1',
      'admin-a',
    );

    const client = prisma as unknown as {
      user_roles: { deleteMany: jest.Mock };
    };
    expect(client.user_roles.deleteMany).toHaveBeenCalledWith({
      where: {
        user_id: 'user-a',
        tenant_id: 't-1',
        organization_id: { in: ['school-a'] },
      },
    });
  });

  it('preserves other-school sessions and assignments when a grant survives', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-a'
        ? [{ role: 'admin', organization_id: 'school-a' }]
        : [
            { role: 'teacher', organization_id: 'school-a' },
            { role: 'teacher', organization_id: 'school-b' },
          ],
    );
    const client = prisma as unknown as {
      user_roles: { count: jest.Mock };
      user_sessions: { updateMany: jest.Mock };
      subject_assignments: { updateMany: jest.Mock };
    };
    client.user_roles.count.mockResolvedValue(1);

    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-a', user_id: 'user-shared', organization_id: 'school-a' },
      't-1',
      'admin-a',
    );

    expect(client.user_sessions.updateMany).not.toHaveBeenCalled();
    expect(client.subject_assignments.updateMany).toHaveBeenCalledWith({
      where: {
        teacher_user_id: 'user-shared',
        tenant_id: 't-1',
        is_active: true,
        classes: { organization_id: { in: ['school-a'] } },
      },
      data: { is_active: false, updated_at: expect.any(Date) },
    });
  });

  it('keeps the tenant-wide cascade for a tenant-wide actor', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-1' ? [{ role: 'admin' }] : [{ role: 'teacher' }],
    );

    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1', organization_id: 'school-a' },
      't-1',
      'admin-1',
    );

    const client = prisma as unknown as {
      user_roles: { deleteMany: jest.Mock };
    };
    expect(client.user_roles.deleteMany).toHaveBeenCalledWith({
      where: { user_id: 'user-1', tenant_id: 't-1' },
    });
  });

  // Row state, not only the call: the real revokeAllUserSessions runs against
  // an in-memory session store that honours the user and tenant predicates.
  const sessionStore = (
    rows: { user_id: string; tenant_id: string; is_active: boolean }[],
  ) =>
    jest.fn(
      async ({ where }: { where: { user_id: string; tenant_id?: string } }) => {
        let count = 0;
        for (const row of rows) {
          const tenantMatches =
            where.tenant_id === undefined || row.tenant_id === where.tenant_id;
          if (row.user_id === where.user_id && tenantMatches && row.is_active) {
            row.is_active = false;
            count += 1;
          }
        }
        return { count };
      },
    );

  it('a surviving sibling grant leaves the sibling-school session active', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-a'
        ? [{ role: 'admin', organization_id: 'school-a' }]
        : [
            { role: 'teacher', organization_id: 'school-a' },
            { role: 'teacher', organization_id: 'school-b' },
          ],
    );
    const client: {
      user_roles: { count: jest.Mock };
      user_sessions: { updateMany: jest.Mock };
    } = prisma;
    client.user_roles.count.mockResolvedValue(1);
    const rows = [
      { user_id: 'user-shared', tenant_id: 't-1', is_active: true },
    ];
    client.user_sessions.updateMany.mockImplementation(sessionStore(rows));

    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-a', user_id: 'user-shared', organization_id: 'school-a' },
      't-1',
      'admin-a',
    );

    expect(rows).toEqual([
      { user_id: 'user-shared', tenant_id: 't-1', is_active: true },
    ]);
  });

  it('tenant-wide exit with a surviving grant revokes this tenant sessions', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-1' ? [{ role: 'admin' }] : [{ role: 'teacher' }],
    );
    const client: {
      user_roles: { count: jest.Mock };
      user_sessions: { updateMany: jest.Mock };
    } = prisma;
    client.user_roles.count.mockResolvedValue(1);
    const rows = [{ user_id: 'user-1', tenant_id: 't-1', is_active: true }];
    client.user_sessions.updateMany.mockImplementation(sessionStore(rows));

    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1', organization_id: 'school-a' },
      't-1',
      'admin-1',
    );

    expect(client.user_sessions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          user_id: 'user-1',
          tenant_id: 't-1',
          is_active: true,
        }),
      }),
    );
    expect(rows[0].is_active).toBe(false);
  });

  it('refuses rather than guessing when the staff school is unknown', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-a'
        ? [{ role: 'admin', organization_id: 'school-a' }]
        : [{ role: 'teacher', organization_id: 'school-a' }],
    );

    await expect(
      offboardStaff(
        prisma,
        supabase,
        { id: 'staff-?', user_id: 'user-?' },
        't-1',
        'admin-a',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('reads the school on both sides of the ceiling', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-1' ? [{ role: 'admin' }] : [{ role: 'teacher' }],
    );

    await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1', organization_id: 'school-a' },
      't-1',
      'admin-1',
    );

    const client = prisma as unknown as {
      user_roles: { findMany: jest.Mock; groupBy: jest.Mock };
    };
    expect(client.user_roles.findMany.mock.calls[0][0].select).toEqual({
      role: true,
      organization_id: true,
    });
    expect(client.user_roles.groupBy.mock.calls[0][0].by).toEqual([
      'role',
      'organization_id',
    ]);
  });
});
