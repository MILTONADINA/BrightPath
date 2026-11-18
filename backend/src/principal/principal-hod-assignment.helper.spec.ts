import { Prisma } from '@prisma/client';
import { assertHeadsDepartment } from '../hod/hod-headship';
import { assignPrincipalHod } from './principal-hod-assignment.helper';

function sqlText(query: unknown): string {
  return ((query as Prisma.Sql).strings ?? []).join(' ').replace(/\s+/g, ' ');
}

describe('assignPrincipalHod', () => {
  function harness() {
    const department = {
      id: '00000000-0000-4000-8000-000000000201',
      name: 'Science W012',
      organization_id: '00000000-0000-4000-8000-000000000202',
      school_id: null,
      head_of_department_id: 'staff-old-W012',
    };
    const staffByUser = new Map([
      ['user-old-W012', { id: 'staff-old-W012', user_id: 'user-old-W012' }],
      ['user-new-W012', { id: 'staff-new-W012', user_id: 'user-new-W012' }],
      ['user-next-W012', { id: 'staff-next-W012', user_id: 'user-next-W012' }],
    ]);
    let openAssignment: {
      id: string;
      user_id: string;
      start_date: Date;
    } | null = {
      id: 'assignment-old-W012',
      user_id: 'user-old-W012',
      start_date: new Date('2026-01-01T00:00:00.000Z'),
    };
    const roles = new Set(['user-old-W012']);
    const auditRows: unknown[] = [];
    // Tenancy FR-003 bump audits are kept apart from the assignment audit.
    const authorityAuditRows: any[] = [];
    const notifications: unknown[] = [];
    const staffQueries: Prisma.Sql[] = [];
    const roleQueries: unknown[] = [];
    const elevationRevocations: unknown[] = [];
    const authorityBumps: unknown[] = [];
    let assignmentNumber = 0;
    let lockTail = Promise.resolve();

    const prisma = {
      $transaction: jest.fn(async (work: (tx: any) => Promise<unknown>) => {
        let release: (() => void) | undefined;
        const tx = {
          $queryRaw: jest.fn(async (query: Prisma.Sql) => {
            const text = sqlText(query);
            if (text.includes('FROM public.departments')) {
              const predecessor = lockTail;
              lockTail = new Promise<void>((resolve) => {
                release = resolve;
              });
              await predecessor;
              return [{ ...department }];
            }
            if (text.includes('public.authority_generations')) {
              authorityBumps.push(query.values);
              return [{ generation: BigInt(authorityBumps.length) }];
            }
            if (text.includes('public.bff_sessions')) {
              return [{ installed: false }];
            }
            staffQueries.push(query);
            const requestedUser = query.values.find((value) =>
              staffByUser.has(String(value)),
            );
            const row = requestedUser
              ? staffByUser.get(String(requestedUser))
              : undefined;
            return row ? [row] : [];
          }),
          $executeRaw: jest.fn(async () => 1),
          session_elevations: {
            updateMany: jest.fn(async ({ where }: any) => {
              elevationRevocations.push(where);
              return { count: 0 };
            }),
          },
          user_sessions: {
            updateMany: jest.fn(async () => ({ count: 0 })),
            create: jest.fn(async () => ({ id: 'session-cutoff-W012' })),
          },
          hod_assignments: {
            findFirst: jest.fn(async () =>
              openAssignment ? { ...openAssignment } : null,
            ),
            updateMany: jest.fn(async ({ data }: any) => {
              if (openAssignment) {
                openAssignment = null;
                expect(data.end_date).toBeInstanceOf(Date);
              }
              return { count: 1 };
            }),
            upsert: jest.fn(async ({ create }: any) => {
              assignmentNumber += 1;
              openAssignment = {
                id: `assignment-new-${assignmentNumber}-W012`,
                user_id: create.user_id,
                start_date: create.start_date,
              };
              return { ...openAssignment };
            }),
            count: jest.fn(async ({ where }: any) =>
              openAssignment?.user_id === where.user_id ? 1 : 0,
            ),
          },
          departments: {
            updateMany: jest.fn(async ({ data }: any) => {
              department.head_of_department_id = data.head_of_department_id;
              return { count: 1 };
            }),
            count: jest.fn(async ({ where }: any) =>
              department.head_of_department_id === where.head_of_department_id
                ? 1
                : 0,
            ),
          },
          staff: {
            findFirst: jest.fn(async ({ where }: any) => {
              if (where.id) {
                return [...staffByUser.values()].find(
                  (row) => row.id === where.id,
                );
              }
              return staffByUser.get(where.user_id) ?? null;
            }),
          },
          user_roles: {
            findFirst: jest.fn(async ({ where }: any) => {
              roleQueries.push(where);
              return roles.has(where.user_id)
                ? { id: `role-${where.user_id}` }
                : null;
            }),
            create: jest.fn(async ({ data }: any) => {
              roles.add(data.user_id);
              return { id: `role-${data.user_id}` };
            }),
            deleteMany: jest.fn(async ({ where }: any) => {
              const deleted = roles.delete(where.user_id);
              return { count: deleted ? 1 : 0 };
            }),
          },
          audit_logs: {
            create: jest.fn(async ({ data }: any) => {
              if (data.action === 'AUTHORITY_GENERATION_BUMP') {
                authorityAuditRows.push(data);
                return { id: `authority-audit-${authorityAuditRows.length}` };
              }
              auditRows.push(data);
              return { id: `audit-${auditRows.length}-W012` };
            }),
          },
          notifications: {
            create: jest.fn(async ({ data }: any) => {
              notifications.push(data);
              return { id: `notification-${notifications.length}-W012` };
            }),
          },
        };
        try {
          return await work(tx);
        } finally {
          release?.();
        }
      }),
    };

    const assign = (
      userId: string,
      actorScope = {
        tenantWide: false,
        organizationIds: [department.organization_id],
      },
    ) =>
      assignPrincipalHod(prisma as never, {
        tenantId: '00000000-0000-4000-8000-000000000203',
        departmentId: department.id,
        userId,
        actorUserId: '00000000-0000-4000-8000-000000000204',
        actorScope,
        localDate: '2026-08-17',
        reason: 'succession-W012',
      });
    const authPrisma = {
      staff: {
        findFirst: jest.fn(
          async ({ where }: any) => staffByUser.get(where.user_id) ?? null,
        ),
      },
      departments: {
        findFirst: jest.fn(async () => ({
          head_of_department_id: department.head_of_department_id,
          organization_id: department.organization_id,
        })),
      },
    };
    return {
      assign,
      authPrisma,
      department,
      roles,
      auditRows,
      authorityAuditRows,
      notifications,
      staffQueries,
      roleQueries,
      elevationRevocations,
      authorityBumps,
      openAssignment: () => openAssignment,
      removeStaff: (userId: string) => staffByUser.delete(userId),
    };
  }

  it('atomically transfers authoritative access, history, role, audit, and notification', async () => {
    const db = harness();

    const result = await db.assign('user-new-W012');

    expect(result).toMatchObject({ user_id: 'user-new-W012' });
    expect(db.openAssignment()).toMatchObject({ user_id: 'user-new-W012' });
    expect(db.department.head_of_department_id).toBe('staff-new-W012');
    expect(db.roles.has('user-old-W012')).toBe(false);
    expect(db.roles.has('user-new-W012')).toBe(true);
    expect(db.roleQueries).toContainEqual({
      tenant_id: '00000000-0000-4000-8000-000000000203',
      user_id: 'user-new-W012',
      role: { in: ['hod', 'hod_tvet'] },
      OR: [
        { organization_id: '00000000-0000-4000-8000-000000000202' },
        { organization_id: null },
      ],
    });
    expect(db.auditRows).toHaveLength(1);
    expect(db.auditRows[0]).toMatchObject({
      resource_type: 'department_hod_assignment',
      changes: expect.objectContaining({
        assigned_user_id: 'user-new-W012',
        reason: 'succession-W012',
      }),
    });
    // Feature 42 FR-016 + tenancy FR-003: retiring the predecessor's HOD
    // role ends their tenant assurance and bumps their authority generation.
    expect(db.elevationRevocations).toEqual([
      {
        tenant_id: '00000000-0000-4000-8000-000000000203',
        user_id: 'user-old-W012',
        revoked_at: null,
      },
    ]);
    expect(db.authorityAuditRows).toHaveLength(1);
    expect(db.authorityAuditRows[0]).toMatchObject({
      resource_id: 'user-old-W012',
      changes: expect.objectContaining({ reason: 'ASSIGNMENT' }),
    });
    expect(db.notifications).toHaveLength(1);
    expect(db.notifications[0]).toMatchObject({
      recipient_id: 'user-new-W012',
      type: 'hod_assignment',
    });

    await expect(
      assertHeadsDepartment(
        db.authPrisma as never,
        db.department.id,
        '00000000-0000-4000-8000-000000000203',
        'user-old-W012',
        ['hod'],
        [
          {
            role: 'hod',
            organization_id: '00000000-0000-4000-8000-000000000202',
          },
        ],
      ),
    ).rejects.toThrow('You do not head this department');
    await expect(
      assertHeadsDepartment(
        db.authPrisma as never,
        db.department.id,
        '00000000-0000-4000-8000-000000000203',
        'user-new-W012',
        ['hod'],
        [
          {
            role: 'hod',
            organization_id: '00000000-0000-4000-8000-000000000202',
          },
        ],
      ),
    ).resolves.toBeUndefined();
  });

  it('serializes different-user replacements and leaves one authoritative winner', async () => {
    const db = harness();
    const results = await Promise.all([
      db.assign('user-new-W012'),
      db.assign('user-next-W012'),
    ]);

    expect(results).toHaveLength(2);
    expect(db.openAssignment()).toMatchObject({ user_id: 'user-next-W012' });
    expect(db.department.head_of_department_id).toBe('staff-next-W012');
    expect(db.auditRows).toHaveLength(2);
  });

  it('preserves a legitimate idempotent assignment without duplicate events', async () => {
    const db = harness();
    const first = await db.assign('user-new-W012');
    const second = await db.assign('user-new-W012');

    expect(second).toEqual(first);
    expect(db.auditRows).toHaveLength(1);
    expect(db.notifications).toHaveLength(1);
    expect(db.roles.has('user-new-W012')).toBe(true);
  });

  it('rejects a non-active or foreign staff user before any mutation', async () => {
    const db = harness();
    db.removeStaff('user-new-W012');

    await expect(db.assign('user-new-W012')).rejects.toThrow(
      'Active staff member not found',
    );
    expect(db.department.head_of_department_id).toBe('staff-old-W012');
    expect(db.auditRows).toHaveLength(0);
    expect(db.notifications).toHaveLength(0);
  });

  it('rejects a school-scoped actor targeting another school before any write', async () => {
    const db = harness();

    await expect(
      db.assign('user-new-W012', {
        tenantWide: false,
        organizationIds: ['00000000-0000-4000-8000-000000000299'],
      }),
    ).rejects.toThrow('not scoped to the department school');
    expect(db.openAssignment()).toMatchObject({ user_id: 'user-old-W012' });
    expect(db.auditRows).toHaveLength(0);
    expect(db.notifications).toHaveLength(0);
  });

  it('rejects an orphaned department identity even for tenant-wide authority', async () => {
    const db = harness();
    db.department.organization_id = null as never;
    db.department.school_id = null;

    await expect(
      db.assign('user-new-W012', {
        tenantWide: true,
        organizationIds: [],
      }),
    ).rejects.toThrow('Department organization scope is unavailable');
    expect(db.staffQueries).toHaveLength(0);
    expect(db.auditRows).toHaveLength(0);
    expect(db.notifications).toHaveLength(0);
  });

  it('preserves active, probation, and on-leave staff as eligible', async () => {
    const db = harness();
    await db.assign('user-new-W012');

    expect(db.staffQueries).toHaveLength(1);
    expect(db.staffQueries[0].values).toEqual(
      expect.arrayContaining(['active', 'probation', 'on_leave']),
    );
    expect(sqlText(db.staffQueries[0])).toContain('organization_id =');
    expect(db.staffQueries[0].values).toContain(
      '00000000-0000-4000-8000-000000000202',
    );
  });
});
