import { test } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import { expectRouteDenied } from './full-commercial-platform.helpers';
import { expectGradeBackendDenied } from './list-a-role-backend';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A role boundaries, one journey per enabled role
 * (finance preparer and approver here; teacher and operator policy boundaries
 * live in list-a-attendance.spec.ts, and the school administrator's boundary
 * lives in list-a-learners.spec.ts, because
 * every spec file that uses the administrator spends one sign-in of its
 * login budget, harness.check.ts). Each role signs in through the real BFF and opens screens that
 * belong to a list A operation the role does NOT hold
 * (first-school-role.catalogue.ts ROLE_CAPABILITIES). The portal must turn the
 * route away (redirect off it or "Access Denied") and must not paint the
 * screen's own heading.
 *
 * Each journey also attempts its named operation with the actual portal API
 * client in the role's page; an authorized observer re-reads the state. These
 * assertions remain NOT_PROVEN on staging until the CTO runs them. Other
 * screens retain presentation-only coverage. No mutation is intended to succeed.
 *
 * Routes are chosen so that no legacy role route list owns them for the
 * role under test (apps/portal/src/hooks/useCapabilities/roles-*.ts) and the
 * grant-based route admission (routeAdmittedByGrant) opens them only for the
 * holder of the named operation. The school administrator's legacy route list
 * owns the broad /finance and /grades prefixes, so no administrator boundary
 * is asserted on those trees.
 */
const HEADING = {
  attendancePolicy: /attendance policy/i,
  schoolAccess: /school access/i,
  feeDrafts: /fee drafts and versions/i,
  classGradeEntry: /grade entry/i,
  addOneLearner: /add one learner/i,
} as const;
const ASSESSMENT = listAFixture('E2E_TEACHER_GRADE_ASSESSMENT_ID');
const GRADE_SEED = { E2E_TEACHER_GRADE_ASSESSMENT_ID: ASSESSMENT };

declareListAJourney('role boundary finance preparer', ['finance', 'teacher'], GRADE_SEED, () =>
  test.describe('list A role boundaries: finance preparer', () => {
    test('BP-GRADE-DRAFT-001 (backend refusal assertions added; staging NOT_PROVEN): the finance preparer is turned away from teacher grade entry, attendance policy, school access and learner onboarding', async ({
      financePage: page,
      teacherPage,
    }) => {
      await expectGradeBackendDenied(page, teacherPage, ASSESSMENT);
      await expectRouteDenied(page, '/grades/class-entry', HEADING.classGradeEntry);
      await expectRouteDenied(page, '/attendance/policy', HEADING.attendancePolicy);
      await expectRouteDenied(page, '/admin/role-grants', HEADING.schoolAccess);
      await expectRouteDenied(page, '/students/onboard', HEADING.addOneLearner);
    });
  })
);

declareListAJourney('role boundary finance approver', ['financeApprover', 'teacher'], GRADE_SEED, () =>
  test.describe('list A role boundaries: finance approver', () => {
    test('BP-GRADE-DRAFT-001 (backend refusal assertions added; staging NOT_PROVEN): the finance approver is turned away from teacher grade entry, attendance policy, school access and learner onboarding', async ({
      financeApproverPage: page,
      teacherPage,
    }) => {
      await expectGradeBackendDenied(page, teacherPage, ASSESSMENT);
      await expectRouteDenied(page, '/grades/class-entry', HEADING.classGradeEntry);
      await expectRouteDenied(page, '/attendance/policy', HEADING.attendancePolicy);
      await expectRouteDenied(page, '/admin/role-grants', HEADING.schoolAccess);
      await expectRouteDenied(page, '/students/onboard', HEADING.addOneLearner);
    });
  })
);
