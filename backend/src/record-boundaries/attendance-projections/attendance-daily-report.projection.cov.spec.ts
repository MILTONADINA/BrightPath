import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  ATTENDANCE_DAILY_MAX_MARKS,
  readAttendanceDailySource,
  toDailyRow,
} from './attendance-daily-report.projection';

/**
 * BP-REPORT-VIEW-001 (list A row 43) attendance-daily source: the bounded,
 * scoped reads and the per-session row, branch by branch.
 */
const asOf = new Date('2026-11-28T12:00:00Z');
const session = {
  id: 's-1',
  tenant_id: 't',
  organization_id: 'A',
  cohort_id: 'c',
  session_date: new Date('2026-11-27T00:00:00Z'),
  configured_session_id: 'morning',
  policy_version_id: 'pv-1',
};

function prismaWith(over: {
  sessions?: unknown[];
  rostered?: unknown[];
  commits?: unknown[];
  marks?: unknown[];
}) {
  const fake = {
    attendance_sessions: {
      findMany: jest.fn().mockResolvedValue(over.sessions ?? []),
    },
    attendance_session_marks: {
      findMany: jest.fn().mockResolvedValue(over.rostered ?? []),
    },
    attendance_commits: {
      findMany: jest.fn().mockResolvedValue(over.commits ?? []),
    },
    attendance_commit_marks: {
      findMany: jest.fn().mockResolvedValue(over.marks ?? []),
    },
    attendance_corrections: { findMany: jest.fn().mockResolvedValue([]) },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Lagos' }),
    },
  };
  const prisma: PrismaService = fake as never;
  return { fake, prisma };
}

const query = (organizationIds: string[], seekId: string | null = null) => ({
  tenantId: 't',
  organizationIds,
  take: 26,
  seekId,
  asOf,
});

describe('BP-REPORT-VIEW-001 attendance-daily source reads', () => {
  it('BP-REPORT-VIEW-001: no granted school reads nothing at all', async () => {
    const { fake, prisma } = prismaWith({});
    expect(await readAttendanceDailySource(prisma, query([]))).toEqual([]);
    expect(fake.attendance_sessions.findMany).not.toHaveBeenCalled();
  });

  it('BP-REPORT-VIEW-001: the session read carries tenant, granted schools, as-of and the keyset seek; an empty page stops there', async () => {
    const { fake, prisma } = prismaWith({});
    expect(
      await readAttendanceDailySource(prisma, query(['A'], 's-0')),
    ).toEqual([]);
    expect(fake.attendance_sessions.findMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: 't',
        organization_id: { in: ['A'] },
        opened_at: { lte: asOf },
        id: { gte: 's-0' },
      },
      orderBy: { id: 'asc' },
      take: 26,
    });
    expect(fake.attendance_session_marks.findMany).not.toHaveBeenCalled();
  });

  it('BP-REPORT-VIEW-001: without a commit no mark or correction is read and the register is NOT_COMMITTED', async () => {
    const { fake, prisma } = prismaWith({
      sessions: [session],
      rostered: [{ session_id: 's-1', learner_id: 'L1' }],
    });
    const [row] = await readAttendanceDailySource(prisma, query(['A']));
    expect(row.detail).toMatchObject({
      register: 'NOT_COMMITTED',
      unmarked: 1,
      timezone: 'Africa/Lagos',
    });
    expect(fake.attendance_commit_marks.findMany).not.toHaveBeenCalled();
    expect(fake.attendance_corrections.findMany).not.toHaveBeenCalled();
  });

  it('BP-REPORT-VIEW-001: a page whose marks exceed the bound refuses instead of truncating', async () => {
    const { prisma } = prismaWith({
      sessions: [session],
      rostered: Array.from(
        { length: ATTENDANCE_DAILY_MAX_MARKS + 1 },
        (_, i) => ({
          session_id: 's-1',
          learner_id: `L${i}`,
        }),
      ),
    });
    const err = await readAttendanceDailySource(prisma, query(['A'])).catch(
      (e: unknown) => e,
    );
    expect((err as DomainException).code).toBe(
      ErrorCode.ATTENDANCE_PROJECTION_SIZE_EXCEEDED,
    );
  });
});

describe('BP-REPORT-VIEW-001 attendance-daily row', () => {
  it('BP-REPORT-VIEW-001: a status outside PRESENT/ABSENT/EXCUSED is counted as other_status, and a correction under another policy is labelled policy_changed', () => {
    const row = toDailyRow(
      session,
      'UTC',
      [],
      [{ id: 'k', session_id: 's-1', policy_version_id: 'pv-1' }],
      [
        { session_id: 's-1', learner_id: 'L1', status: 'LATE' },
        { session_id: 's-1', learner_id: 'L2', status: 'PRESENT' },
        { session_id: 's-2', learner_id: 'L3', status: 'PRESENT' },
      ],
      [
        {
          commit_id: 'k',
          learner_id: 'L2',
          status: 'ABSENT',
          policy_version_id: 'pv-2',
        },
        {
          commit_id: 'other',
          learner_id: 'L1',
          status: 'PRESENT',
          policy_version_id: 'pv-1',
        },
      ],
    );
    expect(row.detail).toMatchObject({
      other_status: 1,
      present: 0,
      absent: 1,
      counted_marks: 2,
      corrected_marks: 1,
      policy_changed: true,
    });
  });

  it('BP-REPORT-VIEW-001: marks of a session without a commit are ignored; the session policy is reported', () => {
    const row = toDailyRow(
      session,
      'UTC',
      [],
      [],
      [{ session_id: 's-1', learner_id: 'L1', status: 'PRESENT' }],
      [],
    );
    expect(row.detail).toMatchObject({
      present: 0,
      counted_marks: 0,
      policy_version_id: 'pv-1',
      register: 'NOT_COMMITTED',
    });
  });
});
