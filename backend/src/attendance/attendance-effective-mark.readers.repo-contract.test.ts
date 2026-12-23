// BP-ATTENDANCE-CORRECT-001 (feature 31, "Correcting a mark", rules 10-12 and
// 14): every reader of an attendance mark reports the effective mark, over the
// real database. Learners 1-3 were corrected; learner 4 carries two correction
// rows that belong to another tenant and another school and must not count.
import { AnalyticsAccessContext } from '../analytics/analytics-access-scope.helper';
import { getScopedAdvancedAnalyticsOverview } from '../analytics/advanced-analytics-overview.helper';
import { AdvancedEngagementService } from '../analytics/advanced-engagement.service';
import { scanAtRiskStudents } from '../analytics/advanced-engagement-risk.helper';
import { getScopedDashboardStats } from '../analytics/analytics-dashboard-stats.helper';
import { AttendanceBreakdownService } from '../analytics/attendance-breakdown.service';
import { buildAttendanceReportDataset } from '../analytics/attendance-report-dataset.helper';
import { AttendanceSummaryService } from '../analytics/attendance-summary.service';
import { gatherInsightsTenantData } from '../analytics/insights-tenant-data.helper';
import { StatsDashboardService } from '../analytics/stats-dashboard.service';
import { StatsGradeLevelsService } from '../analytics/stats-grade-levels.service';
import { StatsTenantAnalyticsService } from '../analytics/stats-tenant-analytics.service';
import { StatsTrendsService } from '../analytics/stats-trends.service';
import { loadCompleteReportCardAttendance } from '../academic/report-cards/report-card-complete-read.helper';
import { attendanceWhere } from '../academic/report-cards/report-cards.helpers';
import { AuditService } from '../audit/audit.service';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { GdprDataService } from '../gdpr/gdpr-data.service';
import { MedicalRecordsEncryptionService } from '../medical-records/medical-records-encryption.service';
import { loadPreloadAttendance } from '../offline/offline-preload-attendance.util';
import { OwnerAnalyticsService } from '../owner/owner-analytics.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { SyncConflictReadService } from '../sync/sync-conflict-read.service';
import {
  loadCollectionPage,
  readSourceState,
} from '../sync/sync-dataset-page.helper';
import { SyncDeleteAuthzService } from '../sync/sync-delete-authz.service';
import { readConflictServerRecord } from '../sync/sync-operation-base.helper';
import { upsertAttendance } from '../sync/sync-upsert.runners';
import {
  addCorrection,
  EFFECTIVE,
  startEffectiveMarkWorld,
  STORED,
  today,
  W,
} from './attendance-effective-mark.db.spec-helper';
import { AttendanceRecordsService } from './attendance-records.service';
import { AttendanceRegisterCorrectionService } from './attendance-register-correction.service';
import { AttendanceSessionsService } from './attendance-sessions.service';
import { AttendanceStatsService } from './attendance-stats.service';
import { AttendanceTrendsService } from './attendance-trends.service';
import { computeWeeklySummary } from './attendance-weekly-summary.helper';

const ORIGINAL = [STORED[0], STORED[1], STORED[2], undefined];
const DATE = today.toISOString().slice(0, 10);
const SCOPE = { tenantWide: false, organizationIds: [W.SCHOOL] };
const ROLES = ['principal'];
const CONTEXT: AnalyticsAccessContext = {
  tenantId: W.TENANT,
  userId: W.HEAD,
  authorizedRoleRows: [{ role: 'principal', organization_id: W.SCHOOL }],
  organizationScope: SCOPE,
};

interface Mark {
  student_id: string;
  status: string;
  original_status?: string;
}

/** Marks in learner order: [effective, original when corrected]. */
function marks(rows: readonly object[]) {
  const found = [...(rows as Mark[])].sort((a, b) =>
    a.student_id.localeCompare(b.student_id),
  );
  return {
    status: found.map((row) => row.status),
    original: found.map((row) => row.original_status),
  };
}

describe('every reader reports the effective mark', () => {
  let world: ReleaseAuthorityDb;
  let prisma: PrismaService;

  beforeAll(async () => {
    world = await startEffectiveMarkWorld();
    prisma = world.prisma;
  }, 600_000);

  afterAll(async () => {
    await world.stop();
  });

  const records = () => new AttendanceRecordsService(prisma);
  const dashboard = () => ({}) as StatsDashboardService;
  const storedMarks = async () =>
    (
      await prisma.attendance_entries.findMany({
        where: { attendance_record_id: W.RECORD },
        orderBy: { student_id: 'asc' },
        take: 10,
      })
    ).map((row) => row.status);

  it('record list and single record read', async () => {
    const list = await records().findAllRecords(W.HEAD, W.CLASS, today, undefined, undefined, 1, 25, ROLES); // prettier-ignore
    const one = await records().findOneRecord(W.RECORD, W.TENANT, W.HEAD, ROLES); // prettier-ignore

    for (const record of [list.data[0], one]) {
      expect(marks(record.attendance_entries)).toEqual({
        status: EFFECTIVE,
        original: ORIGINAL,
      });
      expect(record.attendance_entries[0]).not.toHaveProperty(
        'attendance_entry_corrections',
      );
    }
  });

  it('a learner record read', async () => {
    const page = await records().findStudentRecords(W.HEAD, W.student(1), undefined, undefined, 1, 25, ROLES); // prettier-ignore

    expect(page.data).toEqual([
      { status: 'late', original_status: 'present', date: DATE },
    ]);
  });

  it('session list and session read', async () => {
    const sessions = new AttendanceSessionsService(prisma);
    const list = await sessions.listSessions(W.HEAD, 20, ROLES);
    const one = await sessions.getSession(W.HEAD, W.RECORD, ROLES);
    const existing = await sessions.createSession(W.HEAD, W.SECTION, DATE, ROLES); // prettier-ignore

    for (const session of [list.data[0], one, existing]) {
      expect(session.attendance_records.map((r) => r.status).sort()).toEqual(
        [...EFFECTIVE].sort(),
      );
    }
  });

  it('weekly summary', async () => {
    await expect(computeWeeklySummary(prisma, W.TENANT)).resolves.toEqual({
      totalRecords: 4,
      totalPresent: 3,
      totalAbsent: 0,
      totalLate: 1,
      attendanceRate: 75,
    });
  });

  it('daily trends', async () => {
    const trends = await new AttendanceTrendsService(prisma).getTrends(W.HEAD, 1, SCOPE); // prettier-ignore

    expect(trends[0]).toMatchObject({
      present: 3,
      absent: 0,
      attendanceRate: 75,
    });
  });

  it('school, class and learner statistics', async () => {
    const stats = new AttendanceStatsService(prisma);
    const school = await stats.getSchoolStats(W.HEAD, today, SCOPE);
    const klass = await stats.getClassStats(W.HEAD, W.CLASS, today, ROLES);
    const learner = await stats.getStudentStats(W.HEAD, W.student(1), undefined, undefined, ROLES); // prettier-ignore

    expect(school).toMatchObject({ present: 3, absent: 0, late: 1 });
    expect(klass).toMatchObject({ present: 3, absent: 0, late: 1 });
    expect(learner).toMatchObject({ present: 0, late: 1, total: 1 });
  });

  it('teacher statistics', async () => {
    const stats = await new AttendanceStatsService(prisma).getTeacherStats(W.HEAD, W.HEAD, SCOPE); // prettier-ignore

    expect(stats).toMatchObject({ markedSessions: 1, attendanceRate: 75 });
  });

  it('report card attendance', async () => {
    const term = await prisma.terms.findFirstOrThrow({ where: { id: W.TERM } });
    const rows = await loadCompleteReportCardAttendance(
      prisma,
      attendanceWhere([1, 2, 3, 4].map(W.student), W.TENANT, term),
    );

    expect(marks(rows).status).toEqual(EFFECTIVE);
  });

  it('owner analytics rate', async () => {
    const metrics = await new OwnerAnalyticsService(prisma).getAggregatedMetrics(W.TENANT, { start: DATE, end: DATE }); // prettier-ignore

    expect(metrics.attendance_rate).toBe(75);
  });

  it('learner data export carries the effective mark and every version', async () => {
    const service = new GdprDataService(
      prisma,
      {} as MedicalRecordsEncryptionService,
    );
    const output = JSON.stringify(
      await service.requestDataExport(W.profile(1), 'json', W.TENANT),
    );
    const parsed = JSON.parse(output) as Record<string, unknown>;
    const attendance = findKey(parsed, 'attendance') as Array<
      Mark & { versions?: Array<{ version_no: number; status: string }> }
    >;

    expect(attendance).toHaveLength(1);
    expect(attendance[0]).toMatchObject({
      status: 'late',
      original_status: 'present',
    });
    expect(attendance[0].versions).toEqual([
      expect.objectContaining({ version_no: 2, status: 'absent' }),
      expect.objectContaining({ version_no: 3, status: 'late' }),
    ]);
  });

  it('offline preload', async () => {
    const rows = await loadPreloadAttendance(prisma, W.TENANT, today, 50, SCOPE); // prettier-ignore

    expect(marks(rows).status).toEqual(EFFECTIVE);
  });

  it('sync dataset page', async () => {
    const page = await loadCollectionPage(prisma, 'attendance', datasetScope(), null, 50); // prettier-ignore

    expect(marks(page.rows).status).toEqual(EFFECTIVE);
  });

  it('sync conflict record reads', async () => {
    const authz = {
      assertCanDelete: jest.fn(),
    } as Partial<SyncDeleteAuthzService> as SyncDeleteAuthzService;
    const viaBase = await readConflictServerRecord(prisma, 'attendance_records', W.RECORD, W.TENANT); // prettier-ignore
    const viaRead = await new SyncConflictReadService(prisma, authz).read('attendance_records', W.RECORD, W.TENANT, W.HEAD, ROLES); // prettier-ignore

    for (const record of [viaBase, viaRead]) {
      expect(
        marks((record as { attendance_entries: Mark[] }).attendance_entries)
          .status,
      ).toEqual(EFFECTIVE);
    }
  });

  it('a stale sync push answers with the effective marks', async () => {
    const push = replay(syncPush(EFFECTIVE, new Date(0)));

    await expect(push).rejects.toMatchObject({ code: 'SYNC.CONFLICT' });
    const error = await push.catch((thrown: unknown) => thrown);
    const server = findKey(error, 'attendance_entries') as Mark[];
    expect(marks(server).status).toEqual(EFFECTIVE);
  });

  it('report dataset', async () => {
    const report = await buildAttendanceReportDataset(prisma, CONTEXT, {
      classSectionId: W.SECTION,
      startDate: DATE,
      endDate: DATE,
    });

    expect(report).toMatchObject({
      presentCount: 3,
      absentCount: 0,
      lateCount: 1,
      totalRecords: 4,
    });
    expect(
      report.studentStats.find((row) => row.studentId === W.student(1)),
    ).toMatchObject({ present: 0, late: 1 });
  });

  it('attendance summary', async () => {
    const summary = await new AttendanceSummaryService(prisma, dashboard()).getAttendanceSummary(W.HEAD, CONTEXT); // prettier-ignore

    expect(summary).toMatchObject({
      overallAttendanceRate: 75,
      absentToday: 0,
      lateArrivals: 1,
      chronicAbsence: 1,
    });
  });

  it('dashboard trends', async () => {
    const trends = await new StatsTrendsService(prisma, dashboard()).getAttendanceTrends(W.HEAD, 1, CONTEXT); // prettier-ignore

    expect(trends.at(-1)).toMatchObject({ present: 3, absent: 0, late: 1 });
  });

  it('attendance by class', async () => {
    const rows = await new StatsTenantAnalyticsService(prisma).getAttendanceByClass(W.TENANT, CONTEXT); // prettier-ignore

    expect(rows).toEqual([
      expect.objectContaining({ presentCount: 3, totalCount: 4, rate: 75 }),
    ]);
  });

  it('attendance breakdown', async () => {
    const breakdown = await new AttendanceBreakdownService(prisma, dashboard()).getAttendanceBreakdown(W.HEAD, CONTEXT); // prettier-ignore

    expect(breakdown.total).toBe(4);
    expect(JSON.stringify(breakdown.slices).toLowerCase()).not.toContain(
      'absent',
    );
  });

  it('advanced overview, engagement and dashboard rates', async () => {
    const overview = await getScopedAdvancedAnalyticsOverview(prisma, W.HEAD, CONTEXT); // prettier-ignore
    const engagement = await new AdvancedEngagementService(prisma).getStudentEngagement(W.HEAD, CONTEXT); // prettier-ignore
    const stats = await getScopedDashboardStats(prisma, W.HEAD, ROLES, CONTEXT); // prettier-ignore

    expect(findKey(overview, 'attendanceRate')).toBe(75);
    expect(engagement.attendance.score).toBe(75);
    expect(findKey(stats, 'attendanceRate')).toBe(75);
  });

  it('at-risk scan', async () => {
    const atRisk = await scanAtRiskStudents(prisma, W.TENANT);

    // Stored marks would flag learners 2 and 3 as absent; only 1 is not present.
    expect(atRisk.map((row) => row.id)).toEqual([W.student(1)]);
  });

  it('grade level overview', async () => {
    const levels = await new StatsGradeLevelsService(prisma).getGradeLevelOverview(W.HEAD); // prettier-ignore

    expect(levels[0]).toMatchObject({ avgAttendance: 75 });
  });

  it('insights snapshot', async () => {
    const data = await gatherInsightsTenantData(prisma, W.TENANT);

    expect(data).toMatchObject({
      attendanceRate: 75,
      totalPresent: 3,
      totalAbsent: 0,
    });
  });

  it('a sync replay carrying the effective marks is not a change and rewrites nothing', async () => {
    const register = await prisma.attendance_records.findFirstOrThrow({
      where: { id: W.RECORD },
    });

    await expect(
      replay(syncPush(EFFECTIVE, register.updated_at)),
    ).resolves.toMatchObject({ id: W.RECORD });
    await expect(storedMarks()).resolves.toEqual(STORED);
  });

  it('a sync replay of the original marks of a corrected register is a conflict', async () => {
    const register = await prisma.attendance_records.findFirstOrThrow({
      where: { id: W.RECORD },
    });

    // These equal the stored entries but would undo every correction.
    await expect(
      replay(syncPush(STORED, register.updated_at)),
    ).rejects.toMatchObject({ code: 'SYNC.CONFLICT' });
    await expect(storedMarks()).resolves.toEqual(STORED);
  });

  it('an in-place edit echoing the effective mark leaves the stored entry', async () => {
    await records().upsertEntry(
      {
        attendance_record_id: W.RECORD,
        student_id: W.student(1),
        status: 'late',
        tenant_id: W.TENANT,
      },
      W.TENANT,
      W.HEAD,
      ['teacher'],
    );

    await expect(storedMarks()).resolves.toEqual(STORED);
  });

  it('an in-place edit of a corrected mark is a typed conflict', async () => {
    await expect(
      records().upsertEntry(
        {
          attendance_record_id: W.RECORD,
          student_id: W.student(1),
          status: 'excused',
          tenant_id: W.TENANT,
          correction_reason: 'changed my mind',
        } as Parameters<AttendanceRecordsService['upsertEntry']>[0],
        W.TENANT,
        W.HEAD,
        ['teacher'],
      ),
    ).rejects.toMatchObject({ code: 'ATTENDANCE_CORRECTION_CONFLICT' });
    await expect(storedMarks()).resolves.toEqual(STORED);
  });

  it('a later correction changes the dataset version a phone syncs from', async () => {
    const before = await readSourceState(prisma, datasetScope());
    await addCorrection(prisma, {
      id: 'b0000000-0000-4000-8000-000000000099',
      learner: 3,
      versionNo: 3,
      previous: 'present',
      status: 'present',
    });
    const after = await readSourceState(prisma, datasetScope());

    expect(after.sourceVersion).not.toBe(before.sourceVersion);
  });

  it('approval records the corrected marks; a later correction is refused', async () => {
    const approved = await records().updateRecord(W.RECORD, { status: 'approved' }, W.TENANT, W.HEAD, ROLES); // prettier-ignore

    expect(approved.status).toBe('approved');
    expect(marks(approved.attendance_entries)).toEqual({
      status: EFFECTIVE,
      original: ORIGINAL,
    });
    await expect(
      new AttendanceRegisterCorrectionService(prisma).correct(
        W.HEAD,
        W.TENANT,
        await prisma.access_grants.findMany({ take: 5 }),
        W.RECORD,
        {
          intent_id: 'c0000000-0000-4000-8000-000000000001',
          student_id: W.student(1),
          base_version_no: 3,
          status: 'present',
          reason: 'after approval',
        },
      ),
    ).rejects.toMatchObject({ code: 'ATTENDANCE_CORRECTION_CONFLICT' });
    const read = await records().findOneRecord(W.RECORD, W.TENANT, W.HEAD, ROLES); // prettier-ignore
    expect(marks(read.attendance_entries).status).toEqual(EFFECTIVE);
    await expect(storedMarks()).resolves.toEqual(STORED);
  });

  it('answers the named 503, never the stored mark, without the correction tables', async () => {
    await prisma.$executeRawUnsafe(
      'ALTER TABLE public.attendance_entry_corrections RENAME TO corrections_absent',
    );
    try {
      for (const read of [
        () => records().findOneRecord(W.RECORD, W.TENANT, W.HEAD, ROLES),
        () => computeWeeklySummary(prisma, W.TENANT),
        () => new AttendanceTrendsService(prisma).getTrends(W.HEAD, 1, SCOPE),
        () =>
          new StatsTenantAnalyticsService(prisma).getAttendanceByClass(
            W.TENANT,
            CONTEXT,
          ),
      ]) {
        await expect(read()).rejects.toBeInstanceOf(PendingMigrationException);
      }
    } finally {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE public.corrections_absent RENAME TO attendance_entry_corrections',
      );
    }
  });

  // The test database serves one connection, so the push joins one transaction
  // and its authorization reads run on that connection too.
  function replay(dto: ReturnType<typeof syncPush>) {
    return prisma.$transaction((tx) =>
      upsertAttendance(tx, audit(), dto, W.HEAD, W.TENANT, ROLES),
    );
  }

  function audit() {
    return {
      log: jest.fn().mockResolvedValue(undefined),
    } as Partial<AuditService> as AuditService;
  }

  function datasetScope() {
    return {
      tenantId: W.TENANT,
      schoolId: W.SCHOOL,
      principalId: W.HEAD,
      attendanceSince: today,
    };
  }

  function syncPush(statuses: readonly string[], base: Date) {
    return {
      id: W.RECORD,
      class_id: W.CLASS,
      date: DATE,
      status: 'completed',
      _base_updated_at: base.toISOString(),
      entries: statuses.map((status, index) => ({
        student_id: W.student(index + 1),
        status,
      })),
    };
  }
});

/** First value under `key`, searching nested objects and arrays. */
function findKey(value: unknown, key: string): unknown {
  if (!value || typeof value !== 'object') return undefined;
  if (Object.prototype.hasOwnProperty.call(value, key)) {
    return (value as Record<string, unknown>)[key];
  }
  for (const child of Object.values(value)) {
    const found = findKey(child, key);
    if (found !== undefined) return found;
  }
  return undefined;
}
