import { test } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectRouteDenied } from './full-commercial-platform.helpers';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A role boundaries, one journey per enabled role
 * (platform operator, school administrator, teacher, finance preparer, finance
 * approver). Each role signs in through the real BFF and opens screens that
 * belong to a list A operation the role does NOT hold
 * (first-school-role.catalogue.ts ROLE_CAPABILITIES). The portal must turn the
 * route away (redirect off it or "Access Denied") and must not paint the
 * screen's own heading.
 *
 * Scope, stated plainly: this proves the portal route guard only, which is a
 * presentation control (CLAUDE.md rule 8). The authoritative refusal is the
 * backend's, and it is NOT_PROVEN here: no request to the refused operation is
 * sent. Every journey only reads, so no school data is written and the shared
 * per-worker session of each principal is reused (one sign-in per principal).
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
  platformAccess: /platform access/i,
} as const;

declareListAJourney('role boundary teacher', ['teacher'], {}, () =>
  test.describe('list A role boundaries: teacher', () => {
    test('BP-ATTENDANCE-POLICY-001 (route guard only; backend refusal NOT_PROVEN here): the teacher is turned away from the attendance policy screen, the school access screen and the fee drafts screen', async ({
      teacherPage: page,
    }) => {
      await expectRouteDenied(page, '/attendance/policy', HEADING.attendancePolicy);
      await expectRouteDenied(page, '/admin/role-grants', HEADING.schoolAccess);
      await expectRouteDenied(page, '/finance/collection/fee-drafts', HEADING.feeDrafts);
      await expectRouteDenied(page, '/students/onboard', HEADING.addOneLearner);
    });
  })
);

declareListAJourney('role boundary school administrator', ['admin'], {}, () =>
  test.describe('list A role boundaries: school administrator', () => {
    test('BP-GRANT-ISSUE-001 (platform scope; route guard only, backend refusal NOT_PROVEN here): the school administrator is turned away from the platform access screen that only the platform operator holds', async ({
      adminPage: page,
    }) => {
      await expectRouteDenied(page, '/platform-admin/platform-grants', HEADING.platformAccess);
    });
  })
);

declareListAJourney('role boundary finance preparer', ['finance'], {}, () =>
  test.describe('list A role boundaries: finance preparer', () => {
    test('BP-GRADE-DRAFT-001 (route guard only; backend refusal NOT_PROVEN here): the finance preparer is turned away from teacher grade entry, attendance policy, school access and learner onboarding', async ({
      financePage: page,
    }) => {
      await expectRouteDenied(page, '/grades/class-entry', HEADING.classGradeEntry);
      await expectRouteDenied(page, '/attendance/policy', HEADING.attendancePolicy);
      await expectRouteDenied(page, '/admin/role-grants', HEADING.schoolAccess);
      await expectRouteDenied(page, '/students/onboard', HEADING.addOneLearner);
    });
  })
);

declareListAJourney('role boundary finance approver', ['financeApprover'], {}, () =>
  test.describe('list A role boundaries: finance approver', () => {
    test('BP-GRADE-DRAFT-001 (route guard only; backend refusal NOT_PROVEN here): the finance approver is turned away from teacher grade entry, attendance policy, school access and learner onboarding', async ({
      financeApproverPage: page,
    }) => {
      await expectRouteDenied(page, '/grades/class-entry', HEADING.classGradeEntry);
      await expectRouteDenied(page, '/attendance/policy', HEADING.attendancePolicy);
      await expectRouteDenied(page, '/admin/role-grants', HEADING.schoolAccess);
      await expectRouteDenied(page, '/students/onboard', HEADING.addOneLearner);
    });
  })
);

declareListAJourney('role boundary platform operator', ['operator'], {}, () =>
  test.describe('list A role boundaries: platform operator', () => {
    // Read-only: the shared operator session is reused, no step-up is answered.
    test.use({ readOnlyJourneys: true });

    test('BP-ATTENDANCE-POLICY-001 (route guard only; backend refusal NOT_PROVEN here): the platform operator is turned away from school screens: attendance policy, learner onboarding, teacher grade entry and fee drafts', async ({
      operatorPage: page,
    }) => {
      await expectRouteDenied(page, '/attendance/policy', HEADING.attendancePolicy);
      await expectRouteDenied(page, '/students/onboard', HEADING.addOneLearner);
      await expectRouteDenied(page, '/grades/class-entry', HEADING.classGradeEntry);
      await expectRouteDenied(page, '/finance/collection/fee-drafts', HEADING.feeDrafts);
    });
  })
);
