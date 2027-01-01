// INV-VERIFY-024-CLASS: Enumerates every backend and Edge Function production source and asserts each one naming the attendance entries table is classified.
// BP-ATTENDANCE-CORRECT-001 (feature 31, "Correcting a mark", rule 10): the
// census of every code path that names `attendance_entries`, in the backend and
// the Edge Functions. A reader of the mark column must go through the
// effective-mark helper. A new mention, in a new file or a listed one, fails
// here until it is wired to the helper and recorded, or recorded with the
// reason it reads no mark.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const REPO = resolve(__dirname, '../../..');
const ROOTS = ['backend/src', 'supabase/functions'];
const TEST_FILE = /(\.spec|\.test|_test|\.spec-helper)\.ts$/;
const HELPER_IMPORT =
  /from\s+['"][^'"]*attendance-effective-mark(\.helper|\.ts)?['"]/;

/** Mentions per file whose mark reads and writes go through the helper. */
const EFFECTIVE: Record<string, number> = {
  'backend/src/academic/report-cards/report-card-complete-read.helper.ts': 1,
  'backend/src/analytics/advanced-analytics-overview.helper.ts': 2,
  'backend/src/analytics/advanced-engagement-risk.helper.ts': 1,
  'backend/src/analytics/advanced-engagement.service.ts': 2,
  'backend/src/analytics/analytics-dashboard-stats.helper.ts': 2,
  'backend/src/analytics/attendance-breakdown.service.ts': 1,
  'backend/src/analytics/attendance-report-dataset.helper.ts': 1,
  'backend/src/analytics/attendance-summary.service.ts': 2,
  'backend/src/analytics/insights-tenant-data.helper.ts': 2,
  'backend/src/analytics/stats-grade-levels.service.ts': 1,
  'backend/src/analytics/stats-tenant-analytics.service.ts': 1,
  'backend/src/analytics/stats-trends.service.ts': 2,
  'backend/src/attendance/attendance-correction-sheet.helper.ts': 1,
  'backend/src/attendance/attendance-entries-include.ts': 1,
  'backend/src/attendance/attendance-entry-transaction.helper.ts': 3,
  'backend/src/attendance/attendance-record-read.helper.ts': 4,
  'backend/src/attendance/attendance-record-version.helper.ts': 2,
  'backend/src/attendance/attendance-register-correction-write.helper.ts': 1,
  'backend/src/attendance/attendance-session-mapper.ts': 2,
  'backend/src/attendance/attendance-session-read.helper.ts': 2,
  'backend/src/attendance/attendance-sessions.service.ts': 2,
  'backend/src/attendance/attendance-stats-labelled.helper.ts': 1,
  'backend/src/attendance/attendance-teacher-stats.helper.ts': 2,
  'backend/src/attendance/attendance-trends.service.ts': 1,
  'backend/src/attendance/attendance-weekly-summary.helper.ts': 1,
  'backend/src/gdpr/gdpr-export-attendance.helper.ts': 1,
  'backend/src/offline/offline-preload-attendance.util.ts': 1,
  'backend/src/owner/owner-analytics.service.ts': 2,
  'backend/src/sync/sync-attendance-entries.ts': 6,
  'backend/src/sync/sync-dataset-page.helper.ts': 2,
  'supabase/functions/generate-pdf-report/index.ts': 1,
  'supabase/functions/generate-student-report/index.ts': 1,
  'supabase/functions/get-attendance-report/index.ts': 1,
};

/** Mentions per file that read no mark, each with why. */
const NO_MARK: Record<string, [number, string]> = {
  'backend/src/admin/admin-cost-metrics.service.ts': [1, 'row count only'],
  'backend/src/admin/admin-test-data.controller.ts': [1, 'deletes test rows'],
  'backend/src/analytics/report-dataset-disclosure.helper.ts': [
    2,
    'names relation paths; the dataset is attendance-report-dataset',
  ],
  'backend/src/attendance/attendance-effective-mark.helper.ts': [
    7,
    'the helper itself',
  ],
  'backend/src/attendance/attendance-mark-transaction.helper.ts': [
    2,
    'bulk mark refuses any learner already marked, so no prior mark is read',
  ],
  'backend/src/attendance/attendance-register-update.helper.ts': [
    1,
    'selects student_id only',
  ],
  'backend/src/attendance/dto/attendance-record-response.dto.ts': [
    1,
    'response property; filled by attendance-record-read',
  ],
  'backend/src/backup/backup-restore-guard.helper.ts': [1, 'table name list'],
  'backend/src/sync/dto/sync-push-attendance.dto.ts': [1, 'API description'],
};

function sourceFiles(): string[] {
  return ROOTS.flatMap((root) =>
    readdirSync(join(REPO, root), { recursive: true, encoding: 'utf8' })
      .map((name) => relative(REPO, join(REPO, root, name)))
      .filter((file) => file.endsWith('.ts') && !TEST_FILE.test(file)),
  );
}

/** Source without comments, so prose about the table is not a reader. */
function code(file: string): string {
  return readFileSync(join(REPO, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const mentions = (source: string) =>
  source.match(/\battendance_entries\b/g)?.length ?? 0;

describe('census of attendance mark readers', () => {
  const found = Object.fromEntries(
    sourceFiles()
      .map((file) => [file, mentions(code(file))] as const)
      .filter(([, count]) => count > 0),
  );

  it('lists every file that names the entries table, mention by mention', () => {
    expect(found).toEqual({
      ...EFFECTIVE,
      ...Object.fromEntries(
        Object.entries(NO_MARK).map(([file, [count]]) => [file, count]),
      ),
    });
  });

  it('every mark reader imports the effective-mark helper', () => {
    const without = Object.keys(EFFECTIVE).filter(
      (file) => !HELPER_IMPORT.test(code(file)),
    );

    expect(without).toEqual([]);
  });
});
