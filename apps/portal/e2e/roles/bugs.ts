/**
 * Known product bugs, keyed `<role>:<kind>:<detail>`. A matching test is
 * pinned with test.fail(<symptom holds>, ...) from INSIDE the test body, after
 * the response was observed. The pin therefore applies only when the observed
 * outcome IS the documented symptom: a 500, a 401, a timeout or a leaked
 * marker that is not the documented symptom leaves the test un-pinned and red,
 * and the day the bug is fixed the symptom disappears and the plain assertion
 * passes (the follow-up flips the pin off, see CTO ruling R1).
 *
 * BUG-01/02/03 are fixed by PR #338 and BUG-05/06 by PR #340 (both open);
 * BUG-07 (invoice by foreign id answers 200 {data:null}) is not yet fixed anywhere;
 * BUG-04 was fixed by PR #336, already merged into this branch, so it has no pin here.
 * Pure data: no I/O at import time, so policy.check.ts can exercise it.
 */
export type Observed = { status?: number; text: string; errors?: string[] };
/**
 * What a UI bug legitimately changes on the page. Everything else the route
 * test asserts stays strict even while the bug is pinned: only console lines
 * matching `errors` are the bug's own noise, and only a `crashPage` bug
 * replaces the heading and body text with the error boundary.
 */
export type Tolerance = { errors: RegExp[]; crashPage: boolean };

export type KnownBug = {
  id: string;
  title: string;
  /** True only when `observed` shows exactly the documented failure. */
  symptom: (observed: Observed, marker?: string) => boolean;
  tolerance?: Tolerance;
};

/** The tolerance in force: only when the observation IS the documented symptom. */
export const toleranceFor = (bug: KnownBug | undefined, observed: Observed): Tolerance | undefined =>
  bug && bug.symptom(observed) ? bug.tolerance : undefined;

/** Console lines the pinned bug does not explain; they keep failing the test. */
export const unexplainedErrors = (errors: string[], tolerance?: Tolerance): string[] =>
  tolerance ? errors.filter((e) => !tolerance.errors.some((re) => re.test(e))) : errors;

const dataField = (text: string): unknown => {
  try {
    return (JSON.parse(text) as { data?: unknown }).data;
  } catch {
    return undefined;
  }
};

const leaksMarker = (o: Observed, marker?: string): boolean =>
  o.status === 200 && marker !== undefined && JSON.stringify(dataField(o.text) ?? null).includes(marker);

// BUG-01: pinned with test.fail() (CTO ruling R1) until the fixing PR merges.
const CLASS_NULL: KnownBug = {
  id: 'BUG-01',
  title: 'GET /classes/:id answers 200 {data:null} for an out-of-scope id instead of 403/404',
  symptom: (o) => o.status === 200 && dataField(o.text) === null,
};
// BUG-02: pinned with test.fail() (CTO ruling R1) until the fixing PR merges.
const SIBLING_STUDENT: KnownBug = {
  id: 'BUG-02',
  title: 'GET /students/:id returns the full record of a sibling school (school-scoped caller)',
  symptom: leaksMarker,
};
// BUG-03: pinned with test.fail() (CTO ruling R1) until the fixing PR merges.
const SCHOOL_BASIC: KnownBug = {
  id: 'BUG-03',
  title: 'GET /organization/schools/:id/basic returns a sibling school to any school-scoped role',
  symptom: leaksMarker,
};
// BUG-07: pinned with test.fail() (CTO rulings R1, R8); identical on dev, no fixing PR yet.
const INVOICE_NULL: KnownBug = {
  id: 'BUG-07',
  title: 'GET /finance/invoices/:id answers 200 {data:null} for a foreign id instead of 403/404',
  symptom: (o) => o.status === 200 && dataField(o.text) === null,
};
const ATTENDANCE_TYPEERROR = /attendanceRecords\.filter is not a function/;
// BUG-05: pinned with test.fail() (CTO ruling R1) until the fixing PR merges.
const ATTENDANCE: KnownBug = {
  id: 'BUG-05',
  title: 'attendance page crashes: attendanceRecords.filter is not a function (error boundary)',
  // Only the documented TypeError pins the test: the generic error boundary text
  // alone would also excuse any other crash on the page.
  // The console line can land after the snapshot was taken; the boundary prints the same message on the page.
  symptom: (o) => (o.errors ?? []).some((e) => ATTENDANCE_TYPEERROR.test(e)) || ATTENDANCE_TYPEERROR.test(o.text),
  // The crash renders the error boundary, which logs the thrown error (see
  // components/shared/ErrorBoundary.tsx) and React's component-stack line.
  tolerance: {
    errors: [/attendanceRecords\.filter is not a function/, /^The above error occurred in the </, /\[ErrorBoundary\]|ErrorBoundary caught an error/],
    crashPage: true,
  },
};
// BUG-06: pinned with test.fail() (CTO ruling R1) until the fixing PR merges.
const SETTINGS_403: KnownBug = {
  id: 'BUG-06',
  title: '/admin/school-settings calls GET /communication/settings which the admin is refused (403)',
  symptom: (o) => (o.errors ?? []).some((e) => /HTTP 403 GET \S*communication\/settings/.test(e)),
  // Only the refused request itself; the page must still render its heading and text.
  tolerance: { errors: [/^HTTP 403 GET \S*communication\/settings$/], crashPage: false },
};

export const BUGS: Record<string, KnownBug> = {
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
for (const role of ['admin', 'finance']) {
  for (const label of ['tenant A school 2', 'tenant B school 1', 'tenant B school 2']) {
    BUGS[`${role}:iso:invoice:${label}`] = INVOICE_NULL;
  }
}
// The owner is tenant-wide: reading its own tenant's school 2 is legitimate
// (policy.ts expects 200 there), so BUG-03 is pinned for school-scoped roles only.
for (const role of ['admin', 'principal', 'finance', 'teacher', 'parent', 'student']) {
  BUGS[`${role}:iso:school:tenant A school 2`] = SCHOOL_BASIC;
}
