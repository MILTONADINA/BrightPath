import {
  g42Day,
  g42ForeignCursor,
  g42Id,
  g42ListContract,
  g42Prisma,
  g42Table,
  g42Time,
} from '../common/g42-list-semantics.spec-helper';
import { listAttendanceSessions } from './attendance-session-read.helper';
import {
  listConfiguredSessions,
  listSessionRoster,
} from './attendance-configured-session-read.helper';
import { readCommittedSession } from './attendance-commit-read.helper';
import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';
import { attendanceRecordReadWhere } from './attendance-read-scope.helper';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { requireAttendanceCaptureGrants } from './attendance-capture-grant.helper';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import { resolveAttendanceClassOrganizationFromSnapshot } from './attendance-class-ownership.helper';

// Authority discovery is a fixture; selection, seek, page mapping and cursor
// integration below all run the production implementation.
jest.mock('./attendance-read-scope.helper', () => ({
  attendanceRecordReadWhere: jest.fn(),
}));
jest.mock('./attendance-grant-cohort.helper', () => ({
  resolveGrantedAttendanceCohort: jest.fn(),
}));
jest.mock('./attendance-capture-grant.helper', () => ({
  requireAttendanceCaptureGrants: jest.fn(),
}));
jest.mock('../common/organization-scope.helper', () => ({
  resolveActorRoleRows: jest.fn(),
}));
jest.mock('./attendance-class-ownership.helper', () => ({
  resolveAttendanceClassOrganizationFromSnapshot: jest.fn(),
}));

for (const family of [
  'directory',
  'configured',
  'roster',
  'commit',
  'markable',
] as const) {
  g42ListContract(`attendance ${family}`, async () => {
    let school = 's1';
    const row = (n: number) => ({
      id: g42Id(n),
      learner_id: g42Id(n),
      tenant_id: 't1',
      organization_id: 's1',
      cohort_id: 'c1',
      session_id: 'session1',
      commit_id: 'commit1',
      date: g42Day(g42Time(n)),
      created_at: new Date(0),
      session_date: new Date(0),
      opened_at: new Date(0),
      attendance_entries: [],
      classes: null,
      marked_by: 'actor',
      academic_years: { tenant_id: 't1', is_current: true },
    });
    const table = g42Table(
      [2, 4, 6, 8, 10, 12].map(row),
      family === 'directory'
        ? [{ date: 'desc' }, { id: 'desc' }]
        : family === 'roster' || family === 'commit'
          ? 'learner_id'
          : 'id',
    );
    jest
      .mocked(attendanceRecordReadWhere)
      .mockImplementation((_p, tenantId) =>
        Promise.resolve({ tenant_id: tenantId, organization_id: school }),
      );
    jest
      .mocked(resolveGrantedAttendanceCohort)
      .mockImplementation(() => Promise.resolve(school));
    const capture = jest.mocked(requireAttendanceCaptureGrants);
    capture.mockImplementation(() =>
      Promise.resolve([
        {
          organizationId: school,
          role: 'teacher',
          capability: 'BP-ATTENDANCE-CAPTURE-001',
        },
      ]),
    );
    jest.mocked(resolveActorRoleRows).mockResolvedValue([]);
    jest
      .mocked(resolveAttendanceClassOrganizationFromSnapshot)
      .mockImplementation(() => Promise.resolve(school));
    const prisma = await g42Prisma({
      attendance_records: table,
      classes: table,
      attendance_sessions: {
        ...table,
        findFirst: jest.fn((args: { where: { id: string } }) =>
          Promise.resolve({
            ...row(1),
            id: args.where.id,
            organization_id: school,
          }),
        ),
      },
      attendance_session_marks: table,
      attendance_commit_marks: table,
      attendance_commits: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'commit1', committed_at: new Date(0) }),
      },
      attendance_corrections: { findMany: jest.fn().mockResolvedValue([]) },
      profiles: { findMany: jest.fn().mockResolvedValue([]) },
    });
    const endpoint =
      family === 'directory'
        ? 'GET /attendance/sessions'
        : family === 'configured'
          ? 'GET /attendance/configured-sessions'
          : family === 'markable'
            ? 'GET /attendance/markable-classes'
            : `GET /attendance/configured-sessions/:id/${family}`;
    const filter =
      family === 'directory'
        ? {
            where: { tenant_id: 't1', organization_id: 's1' },
            userId: 'actor',
            order: 'date:desc,id:desc',
          }
        : family === 'configured'
          ? { cohortId: 'c1', actorId: 'actor', order: 'id:asc' }
          : family === 'markable'
            ? { userId: 'actor', roles: ['teacher'], order: 'id:asc' }
            : {
                sessionId: 'session1',
                actorId: 'actor',
                ...(family === 'commit' ? { includeHistory: false } : {}),
                order: 'learner_id:asc',
              };
    const binding = {
      endpoint,
      keyKind: family === 'directory' ? ('date-id' as const) : ('id' as const),
      tenantId: 't1',
      schoolIds: family === 'directory' ? null : ['s1'],
      filter,
    };
    return {
      // Directory: date DESC, id DESC. The others keep their id ASC order.
      order: family === 'directory' ? 'desc' : 'asc',
      binding,
      foreignCursor: () =>
        g42ForeignCursor(
          binding,
          g42Id(4),
          g42Day(g42Time(4)).toISOString().slice(0, 10),
        ),
      read: table.findMany,
      insert: (n) => {
        table.rows.push(row(n));
      },
      page: async (cursor, change, limit = 2) => {
        school = change === 'school' ? 's2' : 's1';
        const tenantId = change === 'tenant' ? 't2' : 't1';
        const authority = {
          grants: [
            {
              organizationId: school,
              role: 'teacher' as const,
              capability: 'BP-ATTENDANCE-CAPTURE-001' as const,
            },
          ],
        };
        if (family === 'directory') {
          const out = await listAttendanceSessions(
            prisma,
            tenantId,
            change === 'filter' ? 'other-actor' : 'actor',
            limit,
            ['teacher'],
            cursor,
          );
          return {
            ids: out.data.map((r) => r.id),
            cursor: out.meta.nextCursor,
          };
        }
        if (family === 'configured') {
          const out = await listConfiguredSessions(
            prisma,
            'actor',
            tenantId,
            authority,
            {
              cohort_id: change === 'filter' ? 'c2' : 'c1',
              after: cursor,
              limit,
            },
          );
          return {
            ids: out.data.map((r) => r.id),
            cursor: out.meta.nextCursor,
          };
        }
        if (family === 'markable') {
          const out = await new AttendanceMarkableClassesService(
            prisma,
          ).findPage(
            'actor',
            tenantId,
            change === 'filter' ? ['principal'] : ['teacher'],
            1,
            limit,
            cursor,
          );
          return {
            ids: out.data.map((r) => r.id),
            cursor: out.meta.nextCursor,
          };
        }
        const session = change === 'filter' ? 'session2' : 'session1';
        if (family === 'roster') {
          const out = await listSessionRoster(
            prisma,
            'actor',
            tenantId,
            authority,
            session,
            { after: cursor, limit },
          );
          return {
            ids: out.data.map((r) => r.learner_id),
            cursor: out.meta.nextCursor,
          };
        }
        const out = await readCommittedSession(
          prisma,
          'actor',
          tenantId,
          authority,
          session,
          { after: cursor, limit },
        );
        return {
          ids: out.marks.data.map((r) => r.learner_id),
          cursor: out.marks.meta.nextCursor,
        };
      },
    };
  });
}
