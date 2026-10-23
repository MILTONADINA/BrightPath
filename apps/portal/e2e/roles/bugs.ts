/**
 * Known product bugs, keyed `<role>:<kind>:<detail>`. A matching test is
 * pinned with test.fail(<symptom holds>, ...) from INSIDE the test body, after
 * the response was observed. The pin therefore applies only when the observed
 * outcome IS the documented symptom: a 500, a 401, a timeout or a leaked
 * marker that is not the documented symptom leaves the test un-pinned and red,
 * and the day the bug is fixed the symptom disappears and the plain assertion
 * passes (the follow-up flips the pin off, see CTO ruling R1).
 *
 * BUG-01/02/03 are fixed by PR #338, BUG-05/06 by PR #340, both open.
 * Pure data: no I/O at import time, so policy.check.ts can exercise it.
 */
export type Observed = { status?: number; text: string; errors?: string[] };
export type KnownBug = {
  id: string;
  title: string;
  /** True only when `observed` shows exactly the documented failure. */
  symptom: (observed: Observed, marker?: string) => boolean;
};

const dataField = (text: string): unknown => {
  try {
    return (JSON.parse(text) as { data?: unknown }).data;
  } catch {
    return undefined;
  }
};

const leaksMarker = (o: Observed, marker?: string): boolean =>
  o.status === 200 && marker !== undefined && JSON.stringify(dataField(o.text) ?? null).includes(marker);

const CLASS_NULL: KnownBug = {
  id: 'BUG-01',
  title: 'GET /classes/:id answers 200 {data:null} for an out-of-scope id instead of 403/404',
  symptom: (o) => o.status === 200 && dataField(o.text) === null,
};
const SIBLING_STUDENT: KnownBug = {
  id: 'BUG-02',
  title: 'GET /students/:id returns the full record of a sibling school (school-scoped caller)',
  symptom: leaksMarker,
};
const SCHOOL_BASIC: KnownBug = {
  id: 'BUG-03',
  title: 'GET /organization/schools/:id/basic returns a sibling school to any school-scoped role',
  symptom: leaksMarker,
};
const LOCK_500: KnownBug = {
  id: 'BUG-04',
  title: 'withNaturalKeyLock: SELECT pg_advisory_xact_lock via $queryRaw -> HTTP 500 (void column)',
  symptom: (o) => o.status === 500,
};
const ATTENDANCE: KnownBug = {
  id: 'BUG-05',
  title: 'attendance page crashes: attendanceRecords.filter is not a function (error boundary)',
  symptom: (o) =>
    o.text.includes('Something went wrong') || (o.errors ?? []).some((e) => /filter is not a function/.test(e)),
};
const SETTINGS_403: KnownBug = {
  id: 'BUG-06',
  title: '/admin/school-settings calls GET /communication/settings which the admin is refused (403)',
  symptom: (o) => (o.errors ?? []).some((e) => /HTTP 403 GET \S*communication\/settings/.test(e)),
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
// The owner is tenant-wide: reading its own tenant's school 2 is legitimate
// (policy.ts expects 200 there), so BUG-03 is pinned for school-scoped roles only.
for (const role of ['admin', 'principal', 'finance', 'teacher', 'parent', 'student']) {
  BUGS[`${role}:iso:school:tenant A school 2`] = SCHOOL_BASIC;
}
