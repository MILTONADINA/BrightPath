import {
  ATTENDANCE_CORRECTION_READ_CEILING,
  ATTENDANCE_MEMBER_READ_CEILING,
  CohortExportAttendanceSource,
  UndecidedAttendanceSuppressionPolicy,
  attendanceFilters,
} from './cohort-export-attendance.source';
import {
  CohortExportPayrollBankFileSource,
  PAYROLL_MEMBER_READ_CEILING,
  UnavailablePayrollSnapshotReader,
  payrollFilters,
} from './cohort-export-payroll.source';
import { CohortTooLargeError } from './cohort-export-ports';

const UUID = '11111111-1111-4111-8111-111111111111';
const UUID2 = '22222222-2222-4222-8222-222222222222';

describe('attendance export source guards', () => {
  it('refuses every register until a suppression rule is approved', async () => {
    await expect(
      new UndecidedAttendanceSuppressionPolicy().forOrganization(),
    ).resolves.toBeNull();
  });

  it('accepts exactly one session_id filter', () => {
    expect(attendanceFilters({ session_id: UUID })).toBe(UUID);
    expect(() => attendanceFilters({ session_id: 'not-a-uuid' })).toThrow(
      'filter session_id is not allowed',
    );
    expect(() => attendanceFilters({ other: UUID })).toThrow(
      'filter other is not allowed',
    );
    expect(() => attendanceFilters({})).toThrow('session_id is required');
  });

  function source(overrides: Record<string, unknown>) {
    const prisma = {
      attendance_sessions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            id: UUID,
            session_date: new Date(),
            roster_version: 1,
          }),
      },
      attendance_commits: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            id: 'c1',
            entry_count: 1,
            base_roster_version: 1,
            policy_version_id: 'p',
            committed_at: new Date(),
          }),
      },
      attendance_session_marks: { count: jest.fn().mockResolvedValue(1) },
      attendance_commit_marks: { findMany: jest.fn().mockResolvedValue([]) },
      attendance_corrections: { findMany: jest.fn().mockResolvedValue([]) },
      ...overrides,
    };
    return {
      prisma,
      src: new CohortExportAttendanceSource(
        prisma as never,
        new UndecidedAttendanceSuppressionPolicy(),
      ),
    };
  }

  it('refuses a register whose marks exceed the read ceiling, school-scoped', async () => {
    const marks = Array.from(
      { length: ATTENDANCE_MEMBER_READ_CEILING + 1 },
      (_, i) => ({ learner_id: `l${i}` }),
    );
    const { src, prisma } = source({
      attendance_commit_marks: { findMany: jest.fn().mockResolvedValue(marks) },
    });
    await expect(src.loadRegister('t1', 'o1', UUID)).rejects.toBeInstanceOf(
      CohortTooLargeError,
    );
    expect(
      prisma.attendance_commit_marks.findMany.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't1', organization_id: 'o1', commit_id: 'c1' });
    expect(prisma.attendance_commit_marks.findMany.mock.calls[0][0].take).toBe(
      ATTENDANCE_MEMBER_READ_CEILING + 1,
    );
  });

  it('refuses a register whose corrections exceed the ceiling', async () => {
    const corrections = Array.from(
      { length: ATTENDANCE_CORRECTION_READ_CEILING + 1 },
      (_, i) => ({ learner_id: `l${i}`, version_no: 1, status: 'x' }),
    );
    const { src } = source({
      attendance_corrections: {
        findMany: jest.fn().mockResolvedValue(corrections),
      },
    });
    await expect(src.loadRegister('t1', 'o1', UUID)).rejects.toBeInstanceOf(
      CohortTooLargeError,
    );
  });

  it('needs exactly one school to resolve members', async () => {
    const { src } = source({});
    await expect(
      src.resolveMembers(
        't1',
        { tenantWide: true, organizationIds: [] },
        { session_id: UUID },
      ),
    ).rejects.toThrow('exactly one school');
    await expect(
      src.resolveMembers(
        't1',
        { tenantWide: false, organizationIds: ['a', 'b'] },
        { session_id: UUID },
      ),
    ).rejects.toThrow('exactly one school');
  });
});

describe('payroll export source guards', () => {
  it('the unwired snapshot reader finds nothing and reads no lines', async () => {
    const reader = new UnavailablePayrollSnapshotReader();
    await expect(reader.findSnapshot()).resolves.toBeNull();
    await expect(reader.readLines()).resolves.toEqual([]);
  });

  it('allow-lists the snapshot id and an optional payee', () => {
    expect(payrollFilters({ payroll_snapshot_id: UUID }, false)).toEqual({
      snapshotId: UUID,
      payeeId: null,
    });
    expect(
      payrollFilters({ payroll_snapshot_id: UUID, payee_id: UUID2 }, true),
    ).toEqual({ snapshotId: UUID, payeeId: UUID2 });
    expect(() =>
      payrollFilters({ payroll_snapshot_id: UUID, payee_id: UUID2 }, false),
    ).toThrow('filter payee_id is not allowed');
    expect(() => payrollFilters({}, true)).toThrow(
      'payroll_snapshot_id is required',
    );
  });

  const header = {
    tenant_id: 't1',
    organization_id: 'o1',
    status: 'APPROVED',
    version: 3,
  };

  it('refuses a payroll cohort over the read ceiling', async () => {
    const lines = Array.from(
      { length: PAYROLL_MEMBER_READ_CEILING + 1 },
      (_, i) => ({ payee_id: `p${i}`, organization_id: 'o1', line_version: 1 }),
    );
    const reader = {
      findSnapshot: jest.fn().mockResolvedValue(header),
      readLines: jest.fn().mockResolvedValue(lines),
    };
    const src = new CohortExportPayrollBankFileSource(reader as never);
    await expect(
      src.resolveMembers(
        't1',
        { tenantWide: false, organizationIds: ['o1'] },
        { payroll_snapshot_id: UUID },
      ),
    ).rejects.toBeInstanceOf(CohortTooLargeError);
    expect(reader.readLines).toHaveBeenCalledWith(
      't1',
      'o1',
      UUID,
      null,
      PAYROLL_MEMBER_READ_CEILING + 1,
    );
  });

  it('refuses unapproved, foreign or missing snapshots and multi-school scope', async () => {
    const scope = { tenantWide: false, organizationIds: ['o1'] };
    const filters = { payroll_snapshot_id: UUID };
    for (const snap of [
      null,
      { ...header, status: 'DRAFT' },
      { ...header, organization_id: 'o2' },
      { ...header, tenant_id: 'other' },
    ]) {
      const reader = {
        findSnapshot: jest.fn().mockResolvedValue(snap),
        readLines: jest.fn(),
      };
      await expect(
        new CohortExportPayrollBankFileSource(reader as never).resolveMembers(
          't1',
          scope,
          filters,
        ),
      ).rejects.toThrow('not approved');
      expect(reader.readLines).not.toHaveBeenCalled();
    }
    const src = new CohortExportPayrollBankFileSource(
      new UnavailablePayrollSnapshotReader(),
    );
    await expect(
      src.resolveMembers(
        't1',
        { tenantWide: true, organizationIds: [] },
        filters,
      ),
    ).rejects.toThrow('exactly one school');
    await expect(src.readRows('t1', ['a', 'b'], [], filters)).rejects.toThrow(
      'one school required',
    );
  });

  it('resolves members as payee/version pairs for the single approved school, optionally one payee', async () => {
    const lines = [{ payee_id: 'p1', organization_id: 'o1', line_version: 2 }];
    const reader = {
      findSnapshot: jest.fn().mockResolvedValue(header),
      readLines: jest.fn().mockResolvedValue(lines),
    };
    const src = new CohortExportPayrollBankFileSource(reader as never);
    await expect(
      src.resolveMembers(
        't1',
        { tenantWide: false, organizationIds: ['o1'] },
        { payroll_snapshot_id: UUID },
      ),
    ).resolves.toEqual([
      { source_id: 'p1', organization_id: 'o1', source_version: '3:2' },
    ]);
    expect(reader.findSnapshot).toHaveBeenCalledWith('t1', 'o1', UUID);
  });
});
