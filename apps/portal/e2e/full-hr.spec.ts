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
 * most once (admin, teacher, finance, financeApprover); the list A files use the administrator at most three times
 * (harness.check.ts), so a combined run stays inside the budget.
 *
 * Money and days travel as exact decimal strings (Decimal serialises to a JSON string): the payroll and leave
 * journeys assert the wire value is a string, and the payroll one compares it verbatim.
 */
declareHrDenialJourneys();
declarePayrollJourney();
declareRecruitmentJourney();
declareEmploymentJourney();
declareLeaveJourney();
