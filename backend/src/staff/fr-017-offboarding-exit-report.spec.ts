import { Prisma } from '@prisma/client';
import {
  offboardStaff,
  STAFF_EXIT_REPORT_ON_ERROR,
} from './staff-offboarding.helper';
import type { StaffExitReportLine } from '../auth/web-credentials/staff-exit-report.helper';
import { noCanonicalGrants } from './no-canonical-grants.spec-helper';
const TENANT = '44444444-4444-4444-8444-444444444444';

function makePrisma(opts: { failBff?: boolean } = {}) {
  const client: any = {
    staff: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn().mockResolvedValue({ id: 'staff-1' }),
    },
    classes: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    dormitories: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      groupBy: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(0),
    },
    profiles: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    user_sessions: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({}),
    },
    subject_assignments: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockImplementation((sql: Prisma.Sql) => {
      const text = sql.sql ?? String(sql);
      if (text.includes('to_regprocedure'))
        return Promise.resolve([{ installed: true }]);
      if (text.includes('bff_revoke_all('))
        return Promise.resolve([{ epoch: opts.failBff ? 0 : 2 }]);
      return Promise.resolve([
        { target_is_owner: false, owner_would_remain: true },
      ]);
    }),
  };
  client.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
    work(client),
  );
  return noCanonicalGrants(client);
}

const supabase: any = {
  auth: {
    admin: {
      updateUserById: jest.fn().mockResolvedValue({ data: {}, error: null }),
    },
  },
};

const statusOf = (lines: StaffExitReportLine[], item: string) =>
  lines.find((l) => l.item === item)?.status;

describe('FR-017 offboarding returns a per-item exit report after session revocation', () => {
  it('reports grant, device-session and BFF-session revocation as DONE and keeps count', async () => {
    const prisma = makePrisma();
    const result = await offboardStaff(
      prisma,
      supabase,
      { id: 'staff-1', user_id: 'user-1', organization_id: 'school-1' },
      TENANT,
      'tenant-admin',
    );
    expect(result.count).toBe(1);
    // INV-TENANCY-001: the HR transition repeats the tombstone's tenant
    // predicate instead of writing the primary key the caller passed in.
    expect(prisma.staff.update).toHaveBeenCalledWith({
      where: { id: 'staff-1', tenant_id: TENANT },
      data: expect.objectContaining({ employment_status: 'terminated' }),
    });
    expect(statusOf(result.exit_report, 'GRANT_REVOCATION')).toBe('DONE');
    expect(statusOf(result.exit_report, 'DEVICE_SESSION_REVOCATION')).toBe(
      'DONE',
    );
    expect(statusOf(result.exit_report, 'BFF_SESSION_REVOCATION')).toBe('DONE');
  });

  it('reports each asset, handover, retention, document and payroll item separately as NOT_IN_PROFILE', async () => {
    const result = await offboardStaff(
      makePrisma(),
      supabase,
      { id: 'staff-1', user_id: 'user-1', organization_id: 'school-1' },
      TENANT,
      'tenant-admin',
    );
    for (const item of [
      'ASSET_RETURN',
      'HANDOVER',
      'RETENTION',
      'DOCUMENT_ACCESS',
      'PAYROLL_RECOVERY',
    ])
      expect(statusOf(result.exit_report, item)).toBe('NOT_IN_PROFILE');
    const items = result.exit_report.map((l) => l.item);
    expect(new Set(items).size).toBe(items.length);
  });

  // INV-TENANCY-001 (class IDENTITY_LIFECYCLE): the cross-tenant grant count
  // selects the global disable. The exit report is tenant-visible, so it is
  // identical in both cases; the per-item device/BFF statuses restate the
  // actor's own scope, never the other-tenant answer.
  it('returns the same exit report whether or not a grant survives elsewhere', async () => {
    const offboard = async (grantsElsewhere: number) => {
      const prisma = makePrisma();
      prisma.user_roles.count.mockResolvedValue(grantsElsewhere);
      supabase.auth.admin.updateUserById.mockClear();
      const result = await offboardStaff(
        prisma,
        supabase,
        { id: 'staff-1', user_id: 'user-1', organization_id: 'school-a' },
        TENANT,
        'tenant-admin',
      );
      return { result, prisma };
    };

    const survivor = await offboard(1);
    const lastGrant = await offboard(0);

    expect(survivor.result.exit_report).toEqual(lastGrant.result.exit_report);
    expect(survivor.result.count).toBe(lastGrant.result.count);
    // A tenant-wide actor ends this tenant's sessions in both cases; only the
    // last grant additionally bans the identity.
    expect(
      statusOf(survivor.result.exit_report, 'DEVICE_SESSION_REVOCATION'),
    ).toBe('DONE');
    expect(supabase.auth.admin.updateUserById).toHaveBeenCalledTimes(1);
  });

  it('keeps a school-scoped exit report identical and revokes other tenants only on the last grant', async () => {
    const offboard = async (grantsElsewhere: number) => {
      const prisma = makePrisma();
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
      ]);
      prisma.user_roles.count.mockResolvedValue(grantsElsewhere);
      prisma.user_sessions.updateMany.mockClear();
      const result = await offboardStaff(
        prisma,
        supabase,
        { id: 'staff-1', user_id: 'user-1', organization_id: 'school-a' },
        TENANT,
        'admin-a',
      );
      return {
        result,
        sessions: prisma.user_sessions.updateMany.mock.calls.map(
          ([arg]: [Record<string, unknown>]) => arg,
        ),
      };
    };

    const survivor = await offboard(1);
    const lastGrant = await offboard(0);

    expect(survivor.result.exit_report).toEqual(lastGrant.result.exit_report);
    expect(
      statusOf(lastGrant.result.exit_report, 'DEVICE_SESSION_REVOCATION'),
    ).toBe('NOT_REQUIRED');
    // No other-tenant session is revoked while a grant remains elsewhere.
    expect(survivor.sessions).toHaveLength(0);
    expect(
      lastGrant.sessions.some(
        (arg: Record<string, unknown>) =>
          (arg.where as Record<string, unknown>)?.is_active === true &&
          !(arg.where as Record<string, unknown>)?.tenant_id,
      ),
    ).toBe(true);
  });

  it('a staff row without a login identity reports V1 items as NOT_REQUIRED', async () => {
    const result = await offboardStaff(
      makePrisma(),
      supabase,
      { id: 'staff-1', user_id: null },
      TENANT,
      'tenant-admin',
    );
    expect(statusOf(result.exit_report, 'GRANT_REVOCATION')).toBe(
      'NOT_REQUIRED',
    );
    expect(statusOf(result.exit_report, 'BFF_SESSION_REVOCATION')).toBe(
      'NOT_REQUIRED',
    );
  });

  it('an interrupted exit (BFF revocation fails) rolls back and reports every V1 item INTERRUPTED', async () => {
    let thrown: any;
    try {
      await offboardStaff(
        makePrisma({ failBff: true }),
        supabase,
        { id: 'staff-1', user_id: 'user-1', organization_id: 'school-1' },
        TENANT,
        'tenant-admin',
      );
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeDefined();
    const lines: StaffExitReportLine[] = thrown[STAFF_EXIT_REPORT_ON_ERROR];
    for (const item of [
      'GRANT_REVOCATION',
      'DEVICE_SESSION_REVOCATION',
      'BFF_SESSION_REVOCATION',
    ])
      expect(statusOf(lines, item)).toBe('INTERRUPTED');
    expect(statusOf(lines, 'HANDOVER')).toBe('NOT_IN_PROFILE');
  });
});
