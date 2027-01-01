import { TENANT_OWNER_OPERATIONS } from '@brightpath/shared/capabilities';
import { NAV_OPERATION_BINDINGS } from './navPageBindings';

export { TEACHER_NAV_DECLARATIONS } from './teacherEntries';
export { NAV_OPERATION_BINDINGS };

// J111: keep the staging-only grant out of the release vocabulary. Both the
// menu and the route still check portalRouteInBuild and a fresh projection.
export const SURFACE_BINDINGS: Readonly<Record<string, string>> = Object.freeze({
  ...NAV_OPERATION_BINDINGS,
  '/platform-admin/feature-catalogue': 'platform.feature_catalogue.list',
  // b0101: the payment list (GET /finance/payments) admits the named school
  // grant finance.report.view, which its release requirement publishes.
  '/finance/payments': 'finance.report.view',
  // Feature 30 AS-GL4: the screen reads and creates under the
  // BP-ACADEMIC-LEVEL-001 school grant. Appended last: no grant home moves.
  '/admin/grade-levels': 'BP-ACADEMIC-LEVEL-001',
  // P5-44: the school capability each screen's read or write asks. The owner
  // creates institutions; see NAV_ALSO_ADMITS.
  '/organization/institutions': 'institution_model.policy_version.read',
  '/settings/country': 'settings.country_profile.select',
  '/settings/locale': 'settings.labels.manage',
  '/platform-admin/country-profiles': 'platform.country_profile.publish',
});

/**
 * Pages other duties also open. The binding stays the page's first id; each duty
 * here reads the same page without holding it (FinanceReversals approval,
 * FeePolicyDraftReadAuthority, any emergency duty of feature 09 FR-024.a).
 */
export const NAV_ALSO_ADMITS: Readonly<Record<string, string | readonly string[]>> = Object.freeze({
  // J160, J162: the other two request lists of the competency approvals screen.
  '/tvet/governed': [
    'tvet.competency_rule_request.list',
    'tvet.outcome_invalidation_request.list',
  ],
  '/tertiary/registration-rules': [
    'tertiary.registration_policy.publish',
    'tertiary.late_transition_policy.draft',
    'tertiary.late_transition_policy.publish',
  ],
  '/records/lms-governance': [
    'lms.governance.lms_external_resource_registry.manage',
    'lms.governance.lms_transfer_limits.manage',
  ],
  '/tertiary/academic-periods': 'tertiary.academic_period.publish',
  '/finance/funds': 'finance.fund.correct',
  '/finance/collection/reversals': 'BP-PAYMENT-REVERSAL-001:APPROVE',
  '/admin/core-subjects': ['academic.subject.read', 'academic.subject_catalogue.draft_list'],
  '/organization/institutions': [
    'institution_model.policy_version.publish',
    'institution_model.taxonomy_version.read',
    'institution_model.taxonomy_version.append',
    TENANT_OWNER_OPERATIONS['school.create'],
  ],
  '/finance/collection/fee-drafts': 'BP-FEE-POLICY-PUBLISH-001',
  '/university/course-catalogue': 'university.course.publish',
  '/security/site-safety': 'facility.workorder.complete',
  // Each kind of retained record has its own capability (feature 33 FR-030).
  '/security/retention-policies': ['security.round.record', 'security.incident.review'],
  // The other drafting grants, and the named approvers (FR-019, SR-010).
  '/records/learners': [
    'activity.participation.record',
    'learner.certificate_record.version.draft',
    'learner.record.version.list',
  ],
  '/lms/governed-records': [
    'lms.discussion.retention_plan.draft',
    'lms.offline.quiz.proof.draft',
    // A named approver of any of the three families is answered this list.
    'lms.governed.record.list',
  ],
  '/records/staff': [
    'staffing.subject_assignment.version.draft',
    'institution.milestone_definition.version.draft',
    'staffing.department_membership.version.list',
    'staffing.subject_assignment.version.list',
    'institution.milestone_definition.version.list',
  ],
  // Every other capability whose records the authority rules screen shows.
  '/tvet/authority-rules': [
    'tvet.regulator_authority.version',
    'tvet.accreditor_vocabulary.read',
    'tvet.accreditor_vocabulary.version',
    'tvet.certification_rule.read',
    'university.curriculum_rule.read',
  ],
  '/communication/emergency': [
    'communication.emergency.confirm',
    'communication.emergency.exception',
    'communication.emergency.escalate',
    'communication.emergency.cancel',
    'communication.emergency.close',
  ],
  '/communication/audiences': 'BP-COMMS-AUDIENCE-PUBLISH-001',
  '/communication/quiet-hours': 'BP-COMMS-QUIET-HOURS-SIGN-001',
});

/**
 * Pages a duty may open only from a link it was sent: the route guard admits it,
 * and no menu entry or landing page is offered for it (feature 09 FR-024.a).
 */
export const NAV_OPENS_BY_LINK: Readonly<Record<string, string>> = Object.freeze({
  '/communication/moderation': 'communication.moderation.view',
});

/** Does `admitted` hold the by-link duty of a route that `owns` accepts? */
export function opensByLink(
  admitted: ReadonlySet<string>,
  owns: (route: string) => boolean
): boolean {
  return Object.entries(NAV_OPENS_BY_LINK).some(([route, id]) => owns(route) && admitted.has(id));
}

/** Does `admitted` open `route`, whose binding is `bound`? */
export function opensRoute(route: string, bound: string, admitted: ReadonlySet<string>): boolean {
  const also = Object.prototype.hasOwnProperty.call(NAV_ALSO_ADMITS, route)
    ? NAV_ALSO_ADMITS[route]
    : undefined;
  return [bound, also ?? []].flat().some((id) => admitted.has(id));
}
