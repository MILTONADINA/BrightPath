import { declareHrDenialJourneys } from './full-hr-denial';
import { declareEmploymentJourney } from './full-hr-employment';
import { declareLeaveJourney } from './full-hr-leave';
import { declarePayrollJourney } from './full-hr-payroll';
import { declareRecruitmentJourney } from './full-hr-recruitment';

/**
 * Full-platform HR browser journeys (P7 #48): employment (features 16/17), payroll (29), recruitment (32) and staff
 * work, time and leave (43). All five are outside FIRST_SCHOOL_PORTAL_V1, so:
 *
 *   - the denial journeys (full-hr-denial.ts) run on the local staging stack today (administrator only);
 *   - each admitted journey is declared only when an owner admits its feature (E2E_HR_FEATURES_ADMITTED=true) and
 *     the seeded values it names exist; otherwise one NOT VERIFIED line names what is missing.
 *
 * Sign-in budget (FR-002/FR-006, 5 per identifier per 900 s): one worker for this file signs each principal in at
 * most once (seededAdmin, teacher, finance, financeApprover). The seeded administrator is one identifier shared by
 * every full-*.spec.ts file and the P3 relationship journeys, so a combined run must keep those files inside it.
 *
 * Money and days travel as exact decimal strings (Decimal serialises to a JSON string): the payroll and leave
 * journeys assert the wire value is a string, and the payroll one compares it verbatim.
 *
 * Principal: the school administrator is `seededAdminPage`, seed.sh's role-holding administrator (SYNTH_ADMIN_*
 * read from the gitignored local accounts file by auth.fixture.ts; auth-principals.ts `seededAdmin`). It is never
 * E2E_ADMIN_*: the runner exports those as the invited step-up administrator, which holds a role GRANT but no
 * user_roles row, so the portal's role-label route allowlist refuses it before the screen a journey proves, and a
 * denial observed with it would prove nothing about the feature boundary.
 * The admitted journeys also use seed.sh's teacher (`teacherPage`) and finance preparer and approver
 * (`financePage`, `financeApproverPage`).
 */
declareHrDenialJourneys();
declarePayrollJourney();
declareRecruitmentJourney();
declareEmploymentJourney();
declareLeaveJourney();
