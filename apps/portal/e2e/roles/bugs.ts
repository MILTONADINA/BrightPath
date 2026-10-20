/**
 * Known product bugs, keyed `<role>:<kind>:<detail>`. The suite marks the
 * matching test with test.fail() and the bug id/title, so the run stays honest:
 * the test is expected to fail today and turns red the day the bug is fixed.
 * Evidence for each id is in the E2E report; none is fixed here by design.
 */
export type KnownBug = { id: string; title: string };

const CLASS_NULL: KnownBug = {
  id: 'BUG-01',
  title: 'GET /classes/:id answers 200 {data:null} for an out-of-scope id instead of 403/404',
};
const SIBLING_STUDENT: KnownBug = {
  id: 'BUG-02',
  title: 'GET /students/:id returns the full record of a sibling school (school-scoped caller)',
};
const SCHOOL_BASIC: KnownBug = {
  id: 'BUG-03',
  title: 'GET /organization/schools/:id/basic returns a sibling school to any authenticated role',
};
const LOCK_500: KnownBug = {
  id: 'BUG-04',
  title: 'withNaturalKeyLock: SELECT pg_advisory_xact_lock via $queryRaw -> HTTP 500 (void column)',
};
const ATTENDANCE: KnownBug = {
  id: 'BUG-05',
  title: 'attendance page crashes: attendanceRecords.filter is not a function (error boundary)',
};
const SETTINGS_403: KnownBug = {
  id: 'BUG-06',
  title: '/admin/school-settings calls GET /communication/settings which the admin is refused (403)',
};

export const BUGS: Record<string, KnownBug> = {
  'admin:api:enrollment-create': LOCK_500,
  'admin:ui:/admin/school-settings': SETTINGS_403,
  'parent:ui:/parent/child-attendance': ATTENDANCE,
  'student:ui:/student/attendance': ATTENDANCE,
  'admin:iso:student:tenant A school 2': SIBLING_STUDENT,
  'teacher:iso:student:tenant A school 2': SIBLING_STUDENT,
};

for (const role of ['admin', 'principal', 'teacher']) {
  for (const label of ['tenant A school 2', 'tenant B school 1', 'tenant B school 2']) {
    BUGS[`${role}:iso:class:${label}`] = CLASS_NULL;
  }
}
for (const role of ['owner', 'admin', 'principal', 'finance', 'teacher', 'parent', 'student']) {
  BUGS[`${role}:iso:school:tenant A school 2`] = SCHOOL_BASIC;
}
