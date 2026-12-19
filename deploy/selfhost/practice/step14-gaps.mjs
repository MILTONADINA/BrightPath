// Step-14 GAP catalogue (CTO ruling 2026-12-18). Every GAP the smoke prints names the requirement
// row it blocks and the exact line of the profile that enables or excludes that row. A GAP on an
// enabled row makes the verdict FAIL; only an excluded row may stay a GAP beside a PASS.
// deploy/selfhost/tests/first-school-smoke.test.mjs reads the profile and proves each line.
export const STEP14_PROFILE = 'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md';

const gap = (name, reason, requirement, line, status) => ({ name, reason, requirement, line, status });

/** In the order the smoke reaches them. `status` is `enabled` (list A) or `excluded` (lists B/C). */
export const STEP14_GAPS = Object.freeze({
  'academic-year': gap('academic-year', 'no-catalogued-year-readback', 'BP-ACADEMIC-CALENDAR-001', 102, 'enabled'),
  calendar: gap('calendar', 'no-catalogued-calendar-readback', 'BP-ACADEMIC-CALENDAR-001', 102, 'enabled'),
  class: gap('class', 'no-catalogued-cohort-readback', 'BP-ACADEMIC-COHORT-001', 105, 'enabled'),
  learner: gap('learner', 'no-catalogued-learner-readback', 'BP-LEARNER-ONBOARD-001', 137, 'enabled'),
  enrolment: gap('enrolment', 'requires-learner-and-cohort-readbacks', 'BP-ENROLMENT-CREATE-001', 108, 'enabled'),
  'attendance-policy-readback': gap(
    'attendance-policy-readback', 'no-catalogued-policy-read', 'BP-ATTENDANCE-POLICY-001', 110, 'enabled'),
  'attendance-mark': gap(
    'attendance-mark', 'configured-session-and-commit-require-enrolled-class', 'BP-ATTENDANCE-CAPTURE-001', 112, 'enabled'),
  'attendance-readback': gap(
    'attendance-readback', 'no-catalogued-configured-session-roster-read', 'BP-ATTENDANCE-PROJECTION-001', 115, 'enabled'),
});

export function gapLine(name, catalogue = STEP14_GAPS) {
  const g = catalogue[name];
  if (!g) throw new Error('STEP14_GAP_UNCATALOGUED');
  return `GAP ${g.reason} requirement=${g.requirement} profile-line=${g.line} ${g.status}`;
}
