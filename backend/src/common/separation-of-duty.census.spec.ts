import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { UserRole } from '../auth/roles.decorator';
import {
  TIMETABLE_CAPABILITY,
  TIMETABLE_CAPABILITY_GRANTS_DENY_ALL,
} from './capabilities/timetable.capabilities';
import { TimetableCapabilityGuard } from '../timetable/timetable-capability.guard';
import { TimetableVersionDraftController } from '../timetable/timetable-version-draft.controller';
import { TimetableVersionPublishController } from '../timetable/timetable-version-publish.controller';
import { ACTOR, ORG, TENANT } from '../timetable/timetable-version.spec-helper';

/**
 * Separation-of-duty census (PREFLIGHT G1.6), runtime form. Every release
 * catalogue entry is classified exactly once below:
 *   - TWO_ACTOR_ENTRIES: the entry's duty-separation text names two distinct
 *     actors; each row lists the existing spec files that prove the rule.
 *   - SINGLE_ACTOR_ENTRIES: the text names no second actor that must differ.
 *   - FINDINGS: an open duty rule or capability separation that does not prove
 *     distinct principals. Printed, not failed on, so the exact gap stays visible.
 * The text is read from each entry's `duty_separation` at runtime. No source
 * file is read (INV-VERIFY-024).
 */

interface TwoActorRow {
  readonly id: string;
  readonly proofs: readonly string[];
}

interface FindingRow {
  readonly id: string;
  readonly note: string;
}

const FR_011 = 'src/finance-adjustments/rows/FR-011.spec.ts';
const PROGRAMME_PROOF =
  'src/institution-rules/academic-programme.wiring.spec.ts';
const PARTICIPATION_PROOF =
  'src/analytics/participation-definition.wiring.spec.ts';
const REVERSAL_PROOF =
  'src/finance-collection/ledger/ledger-reversal.fr-028.spec.ts';
const REVERSAL_BRANCHES =
  'src/finance-collection/ledger/ledger-reversal.service.branches.spec.ts';
const WAIVER_PROOF = 'src/finance-collection/finance-waiver.fr-020.spec.ts';
const CREDIT_PROOF =
  'src/finance-collection/ledger/ledger-credit.fr-018.spec.ts';
const DISPUTE_PROOF = 'src/finance-collection/finance-dispute.fr-024.spec.ts';
const REFUND_PROOF =
  'src/finance-adjustments/fr-029-ledger-refund.service.spec.ts';
const APPEAL_PROOF = 'src/finance-adjustments/rows/FR-014.spec.ts';
const AID_INTAKE_PROOF =
  'src/finance-adjustments/aid-intake.service.cov.spec.ts';
const AID_APPLICANT_PROOF =
  'src/finance-adjustments/aid-awards.service.cov.spec.ts';
const AID_REVIEWER_PROOF = 'src/finance-adjustments/rows/FR-017.spec.ts';
const POLICY_PROOF =
  'src/finance-adjustments/finance-policies.service.cov.spec.ts';
const PLAN_PROOF =
  'src/finance-adjustments/finance-plan-agreements.service.spec.ts';
const F18_6_PROOF = 'src/finance-adjustments/f18-row-proofs-us18.6.spec.ts';
const FEE_PUBLISH = 'src/finance/fee-policy-publish.service.spec.ts';
const GRADE_APPROVAL_PROOF =
  'src/academic-publication/fr-008.grade-approval.spec.ts';
const GRADE_PUBLICATION_PROOFS = [
  'src/academic-publication/fr-009.grade-publication.spec.ts',
  'src/academic-publication/fr-014.separation-of-duties.spec.ts',
] as const;
const ROLE_GRANT_PROOFS = [
  'src/auth/role-grants/capped-grant-read-none-decisions.spec.ts',
  'src/auth/role-grants/role-catalogue.LB-06-F04-F06.spec.ts',
] as const;
const APPROVER_PROOF = 'src/approver-grants/approver-grants.spec.ts';
const RESEARCH_POLICY_PROOF =
  'src/university/examination-policies/policy-separation.http.spec.ts';
const RESEARCH_DECISION_PROOF =
  'src/university/university-research-decisions.http.spec.ts';
const SECTION_LINK_PROOF =
  'src/enrolment-read/cohort-section-link.service.spec.ts';
// AS-BA-AC9 and AS-HA-AC9: the assignee, a named approver too, through the route.
const ASSIGNMENT_PROOFS = [
  'src/boarding/assignment-routes.repo-contract.test.ts',
] as const;
const CAPABILITY_PROOF =
  'src/school-capability-grants/school-capability-grants.repo-contract.test.ts';

/**
 * Feature 89's author/publisher restriction is policy-dependent, not approved:
 * "the editor may be barred from publishing their own draft if the policy says
 * so" (features/feature-89-tertiary-timetable.md:165). The school's timetable
 * policy is an LB-07 school value, and `timetable_policy_versions` has no field
 * that could carry the bar (G1.6 decision record, 2026-12-18).
 */
const TIMETABLE_PRINCIPAL_GAP =
  'CAPABILITY_SEPARATION_ONLY; NOT_PROVEN distinct-principal separation: no approved timetable policy requires distinct author/requester and publisher/approver principals; no authoritative request/approve scenario rejects the same principal holding both capabilities';

/**
 * Timetable entries whose duty text names no second actor: three reads and the
 * withdrawal. Feature 89 places the only principal restriction between the
 * draft editor and the publisher (feature-89:165); withdrawal is a "separate
 * capability and effect; cannot publish" (feature-89:167). Decided by the
 * documents in docs/evidence/g1-6-decisions-20261218.md.
 */
const TIMETABLE_SINGLE_ACTOR_BY_DOCUMENTS = [
  'timetable.draft.read',
  'timetable.version.exceptions_read',
  'timetable.version.student_projection_read',
  'timetable.version.withdraw',
] as const;

/**
 * Wave c1: the drafter, the person concerned and the school-named approver are
 * held apart; each row lists the specs that refuse the same person.
 */
const QUALIFICATION_PROOFS = [
  'src/tvet/competency/tvet-assessor-qualification.spec.ts',
  'src/tvet/tvet.module.approvers.spec.ts',
] as const;
const PLACEMENT_RECORD_PROOFS = [
  'src/tvet/tvet-placement-record.spec.ts',
  'src/tvet/tvet.module.approvers.spec.ts',
] as const;
const DISCLOSURE_PROOF =
  'src/alumni/governed-policies/directory-disclosure.spec.ts';
const COST_APPROVAL_PROOF =
  'src/alumni/governed-policies/cost-approval.spec.ts';
const ALUMNI_APPROVERS_PROOF = 'src/alumni/alumni.module.approvers.spec.ts';
const WIRE_PREREQUISITE_PROOF =
  'src/alumni-outcomes/alumni-wire-prerequisites.spec.ts';
const EVIDENCE_PROOF =
  'src/alumni-outcomes/governed-evidence/evidence-lifecycle.spec.ts';
/** Feature 49 evidence routes (ledger BM-242). */
// FR-019 receipts. no accepted review on file;
// supervisor ruling 2026-12-23, owner confirms before main
const ALUMNI_EVIDENCE_TWO_ACTOR_ENTRIES: readonly TwoActorRow[] = [
  ...['enter', 'verify'].map((act) => ({
    id: `alumni.evidence_receipt.${act}`,
    proofs: [
      'src/alumni-outcomes/alumni-outcomes-stored-holder.repo-contract.test.ts',
    ],
  })),
  ...['metric_values', 'geography', 'journey'].flatMap((family) =>
    ['submit', 'publish'].map((act) => ({
      id: `alumni.${family}_evidence.${act}`,
      proofs: [EVIDENCE_PROOF],
    })),
  ),
];

const WAVE_C1_TWO_ACTOR_ENTRIES: readonly TwoActorRow[] = [
  {
    id: 'tvet.assessor_qualification_request.create',
    proofs: [QUALIFICATION_PROOFS[0]],
  },
  {
    id: 'tvet.assessor_qualification_request.review',
    proofs: QUALIFICATION_PROOFS,
  },
  {
    id: 'tvet.placement_record_request.create',
    proofs: [PLACEMENT_RECORD_PROOFS[0]],
  },
  {
    id: 'tvet.placement_record_request.review',
    proofs: PLACEMENT_RECORD_PROOFS,
  },
  {
    id: 'alumni.directory_disclosure_policy.draft',
    proofs: [DISCLOSURE_PROOF],
  },
  {
    id: 'alumni.directory_disclosure_policy.publish',
    proofs: [DISCLOSURE_PROOF, ALUMNI_APPROVERS_PROOF],
  },
  { id: 'alumni.cost_owner_approval.request', proofs: [COST_APPROVAL_PROOF] },
  {
    id: 'alumni.cost_owner_approval.approve',
    proofs: [COST_APPROVAL_PROOF, ALUMNI_APPROVERS_PROOF],
  },
  { id: 'alumni.wire_prerequisite.draft', proofs: [WIRE_PREREQUISITE_PROOF] },
  {
    id: 'alumni.wire_prerequisite.publish',
    proofs: [
      WIRE_PREREQUISITE_PROOF,
      'src/alumni-outcomes/alumni-outcomes.module.approvers.spec.ts',
    ],
  },
];

/**
 * J160 authority data: drafted by one person, published or rejected by another.
 * no accepted review on file; supervisor ruling 2026-12-23,
 * owner confirms before main.
 */
const AUTHORITY_DRAFT_PROOF =
  'src/institution-rules/institution-rules-drafts.repo-contract.test.ts';
/** Entries whose duty-separation text names two distinct actors, with proofs. */
const TWO_ACTOR_ENTRIES: readonly TwoActorRow[] = [
  // J203: another person than the drafter publishes the retention rule.
  // Review: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    id: 'sync.retention_rule.publish',
    proofs: ['src/sync/retained-reports.route.repo-contract.test.ts'],
  },
  // J022 FR-029: another named approver than the drafter activates.
  // Review file: no accepted review on file.
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    id: 'university.research_catalogue.activate',
    proofs: [
      'src/university/research-catalogue/research-catalogue.named.http.spec.ts',
    ],
  },
  {
    id: 'tvet.regulator_authority_draft.create',
    proofs: [AUTHORITY_DRAFT_PROOF],
  },
  {
    id: 'tvet.regulator_authority_draft.publish',
    proofs: [AUTHORITY_DRAFT_PROOF],
  },
  {
    id: 'tvet.regulator_authority_draft.end',
    proofs: [AUTHORITY_DRAFT_PROOF],
  },
  {
    id: 'tvet.accreditor_vocabulary_draft.create',
    proofs: [AUTHORITY_DRAFT_PROOF],
  },
  {
    id: 'tvet.accreditor_vocabulary_draft.publish',
    proofs: [AUTHORITY_DRAFT_PROOF],
  },
  {
    id: 'tvet.accreditor_vocabulary_draft.end',
    proofs: [AUTHORITY_DRAFT_PROOF],
  },
  {
    id: 'tvet.certification_rule_draft.create',
    proofs: [AUTHORITY_DRAFT_PROOF],
  },
  {
    id: 'tvet.certification_rule_draft.publish',
    proofs: [AUTHORITY_DRAFT_PROOF],
  },
  {
    id: 'tvet.certification_rule_draft.end',
    proofs: [AUTHORITY_DRAFT_PROOF],
  },
  // Feature 17 employment records. Ledger BM-242.
  // Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  ...['exit_cancel', 'link_propose', 'link_confirm'].map((act) => ({
    id: `employment.record.${act}`,
    proofs: ['src/staff/employment-ruled-acts.spec.ts'],
  })),
  // Governed LMS records: the drafter never publishes.
  // Review file: no accepted review on file.
  // supervisor ruling 2026-12-23, owner confirms before main
  ...[
    'lms.discussion.hold.draft',
    'lms.discussion.retention_plan.draft',
    'lms.offline.quiz.proof.draft',
    'lms.governed.record.publish',
  ].map((id) => ({
    id,
    proofs: ['src/lms/governed-records/lms-governed-records.http.spec.ts'],
  })),
  // Feature 09 FR-024.d. no accepted review on file;
  // supervisor ruling 2026-12-23, owner confirms before main.
  {
    id: 'communication.moderation.case.appeal_outcome',
    proofs: ['src/communication/moderation/fr-024b-case-school.spec.ts'],
  },
  {
    id: 'communication.moderation.decision.restrict',
    proofs: ['src/communication/moderation/fr-024b-case-school.spec.ts'],
  },
  // J175: the author of a fund never approves or closes it alone, and an
  // allocation rests on a fund a second person approved.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  ...[
    'finance.restricted_fund.draft',
    'finance.restricted_fund.update',
    'finance.restricted_fund.approve',
    'finance.restricted_fund.close',
    'finance.fund_allocation.create',
    'finance.fund_allocation.correct',
  ].map((id) => ({
    id,
    proofs: ['src/finance/restricted-fund-routes.http.spec.ts'],
  })),
  // J175: the linker is never the alumnus whose money it is.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    id: 'alumni.contribution.link-finance',
    proofs: ['src/finance/contribution-link-routes.http.spec.ts'],
  },
  // J109/J110: school grant routes; BM-242.
  // No receipt for the completion yet. Earlier check: verifier-procurement-87db51c28f.json.
  // Review: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    id: 'finance.supplier.change',
    proofs: ['src/purchases/purchases.spec.ts'],
  },
  {
    id: 'finance.purchase_currency.change',
    proofs: ['src/purchases/purchases.spec.ts'],
  },
  {
    id: 'finance.purchase.submit',
    proofs: ['src/purchases/purchases.spec.ts'],
  },
  {
    id: 'finance.purchase.decide',
    proofs: ['src/purchases/purchases.spec.ts'],
  },
  ...['draft', 'publish', 'propose', 'confirm', 'select', 'withdraw'].map(
    (act) => ({
      id: `academic.options.${act}`,
      proofs: [
        'src/billing/options.journey.spec.ts',
        'src/billing/options.http.spec.ts',
      ],
    }),
  ),
  {
    id: 'publication.policy.sign',
    proofs: [
      'src/academic-publication/academic-publication-policy-signing.spec.ts',
    ],
  },
  ...ALUMNI_EVIDENCE_TWO_ACTOR_ENTRIES,
  {
    id: 'identity.platform_administrator.invitation_issue',
    proofs: [
      'src/identity/platform-administrator-invitation.BP-INVITATION-ISSUE-001.spec.ts',
    ],
  },
  {
    id: 'platform.pricing.version.approve',
    proofs: ['src/platform-pricing/price-list.service.spec.ts'],
  },
  {
    id: 'platform.pricing.school_offer.approve',
    proofs: ['src/platform-pricing/price-list.service.spec.ts'],
  },
  // J111 (ledger BM-346). Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    id: 'platform.feature_catalogue.publish',
    proofs: ['src/tenancy-lifecycle/feature-catalogue.service.spec.ts'],
  },
  {
    id: 'platform.plan_entitlements.publish',
    proofs: ['src/platform/plan-entitlement.service.spec.ts'],
  },
  { id: 'finance.settlement.record_manual', proofs: [FR_011, REVERSAL_PROOF] },
  { id: 'finance.correction.prepare', proofs: [FR_011] },
  { id: 'finance.correction.approve', proofs: [FR_011] },
  { id: 'finance.approval_policy.prepare', proofs: [POLICY_PROOF] },
  { id: 'finance.approval_policy.approve', proofs: [POLICY_PROOF] },
  {
    id: 'aid.policy.publish',
    proofs: [AID_INTAKE_PROOF, AID_APPLICANT_PROOF, AID_REVIEWER_PROOF],
  },
  { id: 'finance.plan_agreement.propose', proofs: [PLAN_PROOF] },
  { id: 'finance.plan_agreement.accept', proofs: [PLAN_PROOF] },
  { id: 'finance.plan_agreement.renegotiate', proofs: [F18_6_PROOF] },
  { id: 'finance.plan_referral.create', proofs: [F18_6_PROOF] },
  {
    id: 'aid.application.submit',
    proofs: [AID_APPLICANT_PROOF, AID_REVIEWER_PROOF],
  },
  {
    id: 'aid.decision.record',
    proofs: [AID_APPLICANT_PROOF, AID_REVIEWER_PROOF],
  },
  { id: 'aid.appeal.submit', proofs: [APPEAL_PROOF] },
  { id: 'aid.appeal.decide', proofs: [APPEAL_PROOF] },
  { id: 'finance.fee_item.create', proofs: [FEE_PUBLISH] },
  { id: 'finance.fee_policy_draft.create', proofs: [FEE_PUBLISH] },
  { id: 'finance.fee_policy_draft.revise', proofs: [FEE_PUBLISH] },
  { id: 'finance.fee_policy.publish', proofs: [FEE_PUBLISH] },
  { id: 'finance.credit.request', proofs: [CREDIT_PROOF] },
  { id: 'finance.credit.decide', proofs: [CREDIT_PROOF] },
  { id: 'finance.waiver.request', proofs: [WAIVER_PROOF] },
  { id: 'finance.waiver.decide', proofs: [WAIVER_PROOF] },
  {
    id: 'guardian.review.decide',
    proofs: ['src/identity/guardian-review.spec.ts'],
  },
  {
    id: 'finance.reversal.record',
    proofs: [REVERSAL_PROOF, REVERSAL_BRANCHES],
  },
  {
    id: 'finance.reversal.decide',
    proofs: [REVERSAL_PROOF, REVERSAL_BRANCHES],
  },
  { id: 'finance.dispute.open', proofs: [DISPUTE_PROOF] },
  { id: 'finance.dispute.resolve', proofs: [DISPUTE_PROOF] },
  { id: 'finance.refund.request', proofs: [REFUND_PROOF] },
  // Rows 32, 33: the preparer of a grade can neither decide nor publish it
  // (GRADE.APPROVAL.SELF_FORBIDDEN in each proof).
  { id: 'publication.grade.decide', proofs: [GRADE_APPROVAL_PROOF] },
  { id: 'publication.grade.publish', proofs: [...GRADE_PUBLICATION_PROOFS] },
  { id: 'access.role_grant.issue', proofs: ROLE_GRANT_PROOFS },
  // Operator drafts (feature 30 FR-063): these rows are the first actor's half,
  // as finance.correction.prepare is; the drafter never admits or approves.
  {
    id: 'profile.locale.evidence_submit',
    proofs: ['src/cohort-profiles/operator-approval.FR-063.spec.ts'],
  },
  {
    id: 'release.manifest.draft',
    proofs: ['src/cohort-profiles/operator-approval.FR-063.spec.ts'],
  },
  // Wiring wave a2: the drafter or placer never approves their own record.
  { id: 'university.programme.draft', proofs: [PROGRAMME_PROOF] },
  { id: 'university.programme.publish', proofs: [PROGRAMME_PROOF] },
  {
    id: 'analytics.participation_definition.draft',
    proofs: [PARTICIPATION_PROOF],
  },
  {
    id: 'analytics.participation_definition.publish',
    proofs: [PARTICIPATION_PROOF],
  },
  ...WAVE_C1_TWO_ACTOR_ENTRIES,
  // Feature 88 FR-025: a drafter never publishes.
  ...[
    'university.course.draft',
    'university.course.draft_edit',
    'university.course.publish',
  ].map((id) => ({
    id,
    proofs: [
      'src/university/university-course-writer.FR-025.repo-contract.test.ts',
    ],
  })),
  // BM-242: pin school research routes pending registration, not release.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  // Feature 77 FR-029 / FR-031: nobody decides their own draft or appointment.
  {
    id: 'university.research_policy.publish',
    proofs: [RESEARCH_POLICY_PROOF],
  },
  {
    id: 'university.research_policy.withdraw',
    proofs: [RESEARCH_POLICY_PROOF],
  },
  {
    id: 'university.research_decision.record',
    proofs: [RESEARCH_DECISION_PROOF],
  },
  {
    id: 'university.research_decision.end',
    proofs: [RESEARCH_DECISION_PROOF],
  },
  {
    id: 'university.research_decision.issue',
    proofs: [RESEARCH_DECISION_PROOF],
  },
  {
    id: 'university.research_decision.revoke',
    proofs: [RESEARCH_DECISION_PROOF],
  },
  // BM-242: supervisor decisions await registration; no release admission.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    id: 'university.research_qualifications.approve',
    proofs: [
      'src/university/university-research-supervisor-records.http.spec.ts',
    ],
  },
  {
    id: 'university.research_supervisor.assign',
    proofs: [
      'src/university/university-research-supervisor-records.http.spec.ts',
    ],
  },
  {
    id: 'university.research_supervisor.end',
    proofs: [
      'src/university/university-research-supervisor-records.http.spec.ts',
    ],
  },
  {
    id: 'university.research_qualifications.end',
    proofs: [
      'src/university/university-research-supervisor-records.http.spec.ts',
    ],
  },
  // Feature 77 FR-033: nobody records their own supervisor qualification.
  {
    id: 'university.research_qualifications.record',
    proofs: [
      'src/university/university-research-supervisor-records.http.spec.ts',
    ],
  },
  // Wiring wave b: each named rule is refused in the listed specs.
  {
    id: 'security.entry_procedure.draft.create',
    proofs: [
      'src/security-ops/security-entry-procedures.service.spec.ts',
      'src/security-ops/security-approver-binding.spec.ts',
    ],
  },
  {
    id: 'security.entry_procedure.publish',
    proofs: [
      'src/security-ops/security-entry-procedures.service.spec.ts',
      'src/security-ops/security-approver-binding.spec.ts',
    ],
  },
  {
    id: 'security.retention_policy.draft.create',
    proofs: [
      'src/security-ops/security-retention-policies.service.spec.ts',
      'src/security-ops/security-approver-binding.spec.ts',
    ],
  },
  {
    id: 'security.retention_policy.publish',
    proofs: [
      'src/security-ops/security-retention-policies.service.spec.ts',
      'src/security-ops/security-approver-binding.spec.ts',
    ],
  },
  {
    id: 'security.round.assignment.issue',
    proofs: ['src/security-ops/security-round-assignment-lifecycle.spec.ts'],
  },
  {
    id: 'security.round.assignment.revoke',
    proofs: ['src/security-ops/security-round-assignment-lifecycle.spec.ts'],
  },
  {
    id: 'security.round.assignment.reassign',
    proofs: ['src/security-ops/security-round-assignment-lifecycle.spec.ts'],
  },
  {
    id: 'audit.operation_evidence.publish',
    proofs: [
      'src/audit/operation-evidence-lifecycle.spec.ts',
      'src/security-ops/security-approver-binding.spec.ts',
    ],
  },
  {
    id: 'reportcard.delivery.policy.draft.create',
    proofs: [
      'src/record-boundaries/report-cards/report-card-delivery.controller.FR-046.spec.ts',
      'src/record-boundaries/report-cards/report-card-delivery-lifecycle.spec.ts',
    ],
  },
  {
    id: 'reportcard.delivery.policy.publish',
    proofs: [
      'src/record-boundaries/report-cards/report-card-delivery.controller.FR-046.spec.ts',
      'src/record-boundaries/report-cards/report-card-delivery-lifecycle.spec.ts',
    ],
  },
  {
    id: 'reportcard.delivery.observation.record',
    proofs: [
      'src/record-boundaries/report-cards/report-card-delivery.controller.FR-046.spec.ts',
      'src/record-boundaries/report-cards/report-card-delivery-lifecycle.spec.ts',
    ],
  },
  // Feature 30 FR-021: nobody names, or withdraws, their own nomination
  // (APPROVER_SELF_NAMING in the proof, for both).
  { id: 'access.named_approver.issue', proofs: [APPROVER_PROOF] },
  { id: 'access.named_approver.withdraw', proofs: [APPROVER_PROOF] },
  // Feature 30 FR-028: the assigned person cannot decide their own assignment
  // (ASSIGNMENT_SELF_APPROVAL_REFUSED, under any spelling of their id).
  { id: 'boarding.welfare_assignments.decide', proofs: ASSIGNMENT_PROOFS },
  { id: 'boarding.placement_assignments.decide', proofs: ASSIGNMENT_PROOFS },
  { id: 'staff.hr_assignments.decide', proofs: ASSIGNMENT_PROOFS },
  // Operator drafts (feature 30 FR-063): these rows are the first actor's half,
  // as finance.correction.prepare is; the drafter never admits or approves.
  {
    id: 'academic.subject_catalogue.publish',
    proofs: ['src/billing/subject-catalogue.http.spec.ts'],
  },
  {
    id: 'progression.policy.version.approve',
    proofs: ['src/learner-membership/progression-policies.http.spec.ts'],
  },
  // Wave a1: the drafter never publishes their own version (SR-003, FR-013).
  {
    id: 'staffing.department_membership.version.publish',
    proofs: ['src/departments/school-records/department-membership.spec.ts'],
  },
  {
    id: 'staffing.subject_assignment.version.publish',
    proofs: ['src/hod/subject-assignments/subject-assignment.spec.ts'],
  },
  // P5-44: publisher and drafter are two people.
  // no accepted review on file; supervisor ruling
  // 2026-12-23, owner confirms before main.
  {
    id: 'institution.policy_version.publish',
    proofs: [
      'src/organization/P5-44.institution-country-setup.repo-contract.test.ts',
    ],
  },
  {
    id: 'institution.taxonomy_version.publish',
    proofs: [
      'src/organization/P5-44.institution-country-setup.repo-contract.test.ts',
    ],
  },
  {
    id: 'platform.country_profile.publish',
    proofs: [
      'src/organization/P5-44.institution-country-setup.repo-contract.test.ts',
    ],
  },
  {
    id: 'institution.milestone_definition.version.publish',
    proofs: [
      'src/institution/services/milestone-definitions/milestone-definition.spec.ts',
    ],
  },
  {
    id: 'learner.record.version.publish',
    proofs: ['src/students/learner-records/learner-record-achievement.spec.ts'],
  },
  // J145/J146: only a second nominee can publish the draft.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    id: 'lms.access.publish',
    proofs: ['src/lms/access-grants/access-route.spec.ts'],
  },
  // J158/J159 independent publisher: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    id: 'tertiary.registration_rules.record',
    proofs: [
      'src/university/registration-rules/registration-rules.route.spec.ts',
    ],
  },
  // J071: nobody with the grant acts on their own learner record. No accepted
  // review on file; ledger BM-402.
  {
    id: 'tertiary.registration.commit',
    proofs: ['src/university/tertiary-registration-submit.grant.http.spec.ts'],
  },
  // J071: nobody with the grant acts on their own learner record. No accepted
  // review on file; ledger BM-402.
  {
    id: 'tertiary.registration.submit',
    proofs: ['src/university/tertiary-registration-submit.grant.http.spec.ts'],
  },
  // J071: nobody with the grant acts on their own learner record. No accepted
  // review on file; ledger BM-402.
  {
    id: 'tertiary.registration.add',
    proofs: [
      'src/university/tertiary-registration-transition.grant.http.spec.ts',
    ],
  },
  // J071: nobody with the grant acts on their own learner record. No accepted
  // review on file; ledger BM-402.
  {
    id: 'tertiary.registration.drop',
    proofs: [
      'src/university/tertiary-registration-transition.grant.http.spec.ts',
    ],
  },
  // J071: nobody with the grant acts on their own learner record. No accepted
  // review on file; ledger BM-402.
  {
    id: 'tertiary.registration.swap',
    proofs: [
      'src/university/tertiary-registration-transition.grant.http.spec.ts',
    ],
  },
  // J071: nobody with the grant acts on their own learner record. No accepted
  // review on file; ledger BM-402.
  {
    id: 'tertiary.registration.withdraw',
    proofs: [
      'src/university/tertiary-registration-transition.grant.http.spec.ts',
    ],
  },
  // J071: nobody with the grant acts on their own learner record. No accepted
  // review on file; ledger BM-402.
  {
    id: 'tertiary.registration.correct',
    proofs: [
      'src/university/tertiary-registration-transition.grant.http.spec.ts',
    ],
  },
  // J073: nobody issues a transcript copy of their own record. No accepted
  // review on file; ledger BM-402.
  {
    id: 'tertiary.transcript_copy.issue',
    proofs: ['src/university/tertiary-transcript.http.spec.ts'],
  },
  // J143/J144/J190: only another holder publishes or withdraws the draft.
  // Review file: merge-receipts/verifier-codex-old-governance-land.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    id: 'lms.governance.record.publish',
    proofs: ['src/lms/governance/lms-governance.route.spec.ts'],
  },
  // Feature 96 FR-013: the drafter of a link cannot publish it.
  { id: 'enrolment.cohort_section_link.publish', proofs: [SECTION_LINK_PROOF] },
  // Feature 30 FR-082: nobody grants to, or withdraws from, themselves.
  { id: 'access.school_capability.issue', proofs: [CAPABILITY_PROOF] },
  { id: 'access.school_capability.withdraw', proofs: [CAPABILITY_PROOF] },
  // Feature 04 FR-023: nobody publishes values they wrote.
  {
    id: 'admissions.evidence_criteria.version.publish',
    proofs: [
      'src/admissions-publication-http/evidence-criteria-offer-terms.http.spec.ts',
    ],
  },
  {
    id: 'admissions.offer_terms.version.publish',
    proofs: [
      'src/admissions-publication-http/evidence-criteria-offer-terms.http.spec.ts',
    ],
  },
  {
    id: 'admissions.expiry_policy.version.publish',
    proofs: ['src/admissions-publication-http/expiry-policy.http.spec.ts'],
  },
  {
    id: 'admissions.capacity.version.publish',
    proofs: ['src/admissions-publication-http/capacity.http.spec.ts'],
  },
  // Lanes 4 join: each entry's text names a second actor who must differ.
  {
    id: 'access.duty_rules.platform.approve',
    proofs: ['src/auth/duty-conflicts/duty-rules.service.spec.ts'],
  },
  {
    id: 'access.duty_rules.platform.publish',
    proofs: ['src/auth/duty-conflicts/duty-rules.service.spec.ts'],
  },
  {
    id: 'access.duty_rules.school.approve',
    proofs: [
      'src/auth/duty-conflicts/duty-rules.service.spec.ts',
      'src/auth/duty-conflicts/duty-rules.approver-binding.spec.ts',
    ],
  },
  {
    id: 'access.duty_rules.school.publish',
    proofs: [
      'src/auth/duty-conflicts/duty-rules.service.spec.ts',
      'src/auth/duty-conflicts/duty-rules.approver-binding.spec.ts',
    ],
  },
  {
    id: 'profile.cells.publish',
    proofs: ['src/cohort-profiles/profile-cell-lifecycle.spec.ts'],
  },
  {
    id: 'release.cohort_membership.publish',
    proofs: ['src/cohort-profiles/cohort-membership-lifecycle.spec.ts'],
  },
  {
    id: 'communication.audience.publish',
    proofs: ['src/communication/audiences/comm-approver.binding.spec.ts'],
  },
  {
    id: 'communication.quiet_hours.sign',
    proofs: ['src/communication/audiences/comm-approver.binding.spec.ts'],
  },
  // Feature 36 FR-018b: the author never publishes.
  {
    id: 'saas.cancellation_terms.draft',
    proofs: ['src/tenancy-lifecycle/cancellation-terms.FR-018b.spec.ts'],
  },
  {
    id: 'saas.cancellation_terms.publish',
    proofs: ['src/tenancy-lifecycle/cancellation-terms.FR-018b.spec.ts'],
  },
  {
    id: 'saas.catalog.offer_draft',
    proofs: ['src/tenancy-lifecycle/commercial-offer.FR-008.spec.ts'],
  },
  {
    id: 'saas.catalog.offer_approve',
    proofs: ['src/tenancy-lifecycle/commercial-offer.FR-008.spec.ts'],
  },
  {
    id: 'profile.locale.admit',
    proofs: [
      'src/auth/role-grants/authority-source.operator-drafts.repo-contract.test.ts',
    ],
  },
  {
    id: 'ops.signal_inventory.approve',
    proofs: [
      'src/auth/role-grants/authority-source.operator-drafts.repo-contract.test.ts',
    ],
  },
  {
    id: 'ops.signal_inventory.draft',
    proofs: [
      'src/auth/role-grants/authority-source.operator-drafts.repo-contract.test.ts',
    ],
  },
  {
    id: 'release.manifest.admit',
    proofs: [
      'src/auth/role-grants/authority-source.operator-drafts.repo-contract.test.ts',
    ],
  },
  {
    id: 'release.manifest.transition',
    proofs: [
      'src/auth/role-grants/authority-source.operator-drafts.repo-contract.test.ts',
    ],
  },
];

/** Open rules and policy-dependent principal separation. Printed, not failed. */
const FINDINGS: readonly FindingRow[] = [
  {
    id: 'university.course.retire',
    note: 'FINDING retiring is not compared with who drafted the course: retireCourse (src/university/university-course-publication.helper.ts) refuses only a person without the publish grant; the grant route never gives one person both course duties at once',
  },
  {
    id: 'release.control.admit_manifest',
    note: 'FINDING manifest signers are not compared with the admitting operator: admit (src/release-control/release-control.service.ts:53) passes actorUserId only into the receipt (:74), and checkSignatures (src/common/release-manifest-validation.helper.ts:296) never receives it; the root clause is enforced at src/common/release-manifest-validation.helper.ts:211',
  },
  {
    id: 'finance.collection_policy.prepare',
    note: 'FINDING no catalogued operation approves a collection policy; the rule names an approver that does not exist (src/finance-adjustments/finance-policies.controller.ts:73 is the only collection-policy route)',
  },
  { id: 'timetable.draft.create', note: TIMETABLE_PRINCIPAL_GAP },
  { id: 'timetable.draft.publish', note: TIMETABLE_PRINCIPAL_GAP },
  { id: 'timetable.version.exception_record', note: TIMETABLE_PRINCIPAL_GAP },
  {
    id: 'facility.workorder.safety.record',
    note: 'FINDING the assignee and the completer are refused (src/security-ops/security-governed-lifecycle.spec.ts), but the creator of a work order can still certify it; SECURITY_LIFECYCLE_AUTHORITY is unbound, so the write refuses today',
  },
];

/** Entries whose duty-separation text does not name two distinct actors. */
const SINGLE_ACTOR_ENTRIES: readonly string[] = [
  // J160 authority data reads.
  'tvet.regulator_authority_draft.list',
  'tvet.accreditor_vocabulary_draft.list',
  'tvet.certification_rule_draft.list',
  'tvet.regulator_authority_version.list',
  'tvet.accreditor_vocabulary_version.list',
  'tvet.certification_rule_version.list',
  'tvet.certification_rule_programme.list',
  'university.curriculum_rule_version.list',
  // Governed LMS reads: they record and decide nothing.
  // Review file: no accepted review on file.
  // supervisor ruling 2026-12-23, owner confirms before main
  'lms.governed.record.list',
  'lms.governed.record.post_options',
  // Feature 09: parties are refused; the text names no second actor.
  // no accepted review on file; supervisor ruling
  // 2026-12-23, owner confirms before main.
  'communication.moderation.case.list',
  'communication.moderation.case.read',
  'communication.moderation.case.triage',
  'communication.moderation.case.decision',
  'communication.moderation.case.appeal',
  'communication.moderation.decision.remedy_targets',
  'communication.moderation.decision.restore',
  // Feature 91 reads: they record and decide nothing.
  'tvet.competency.rule_version.read',
  'tvet.competency.attempt.list',
  'tvet.competency.award.decision.list',
  'academic.options.list',
  'academic.options.mine',
  // Feature 24 SV-8: the recorded owner alone reads and sets; no second actor.
  'school.institution_type.list',
  'school.institution_type.pick',
  // Feature 36 FR-018b reads.
  'saas.cancellation_terms.organizations',
  'saas.cancellation_terms.list',
  // Finance screen reads (B1231): read-only; no second actor.
  'finance.fee_draft.read',
  'finance.obligation_batch.read',
  'finance.fee_draft.list',
  'finance.fee_item.list',
  'finance.obligation_batch_item.list',
  'finance.settlement_allocation.list',
  'finance.outstanding_invoice.list',
  'finance.statement_student.list',
  'finance.payment.list',
  'finance.payment_export.list',
  'finance.invoice_export.read',
  'finance.statement.read',
  'finance.fee_choice_school.list',
  'finance.fee_choice_academic_year.list',
  'finance.fee_choice_term.list',
  'finance.fee_choice_grade_level.list',
  'finance.fee_choice_fee_structure.list',
  // Feature 77 FR-032: the enrolled student alone; no second actor.
  'university.research_thesis.submit',
  // Supporting reads of the thesis screens: read-only; no second actor.
  'university.research_thesis.own_project_list',
  'university.research_thesis.dvc_list',
  'university.research_thesis.dvc_stats',
  'university.research_thesis.dvc_pending_list',
  // Feature 30 FR-096/FR-097 school set-up and feature 38's assignment list:
  // one actor writes or reads; the routes name no second actor.
  'academic.grade_level.create',
  // Creates one class; updating and archiving are separate operations.
  'classes.class.create',
  'academic.institution_level.set',
  'conduct.safety_assignment.list',
  // Feature 38 FR-015: a holder of the stored named grant
  // transport.handover_authority.manage, with a second factor, issues, revokes
  // or lists alone; no role admits and the controller names no second actor.
  'transport.handover_authority.issue',
  'transport.handover_authority.revoke',
  'transport.handover_authority.list',
  // Feature 31 FR-041/FR-042/FR-021: reads under the enrolment capability of
  // one school; they write nothing and name no second actor.
  'enrolment.prerequisite-policy.read',
  'enrolment.prerequisite-policy.published-kinds',
  'enrolment.prerequisite.list',
  'enrolment.membership.list',
  // Feature 31 register correction: one actor appends a correction; an approver
  // reopens alone, recording no approval. The routes name no second actor.
  'attendance.register.mark.correct',
  'attendance.register.reopen',
  // Feature 77 FR-025 to FR-028: the school-named research catalogue approver
  // alone lists, drafts and revokes; activation takes a second person (FR-029).
  'university.research_catalogue.activation_list',
  'university.research_catalogue.draft',
  'university.research_catalogue.revoke',
  // Wave c1 reads and the cost revocation: the text names no second person.
  'tvet.assessor_qualification_request.list',
  'tvet.placement_record_request.list',
  'alumni.directory_disclosure_policy.list',
  'alumni.cost_owner_approval.list',
  'alumni.cost_owner_approval.revoke',
  'alumni.wire_prerequisite.list',
  // Feature 49 evidence reads (ledger BM-242): no second actor.
  'alumni.metric_values_evidence.list',
  'alumni.metric_values_evidence.read',
  'alumni.geography_evidence.list',
  'alumni.geography_evidence.read',
  'alumni.journey_evidence.list',
  'alumni.journey_evidence.read',
  'alumni.evidence_receipt.measures',
  'alumni.evidence_receipt.list',
  // J175: a read of linkable payments; no second actor.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'alumni.contribution.linkable_payment.list',
  // J175: reads of the fund pages; they record no act.
  'finance.restricted_fund.list',
  'finance.restricted_fund.read',
  'finance.fund_allocation.settlement.list',
  // FR-026 reads and authoring: the text names no second person.
  'admissions.evidence_criteria.record.list',
  'admissions.evidence_criteria.record.create',
  'admissions.offer_terms.record.list',
  'admissions.offer_terms.record.create',
  'admissions.expiry_policy.record.list',
  'admissions.expiry_policy.record.create',
  'admissions.capacity.record.list',
  'admissions.capacity.record.create',
  // FR-014: one guardian acts on their own learner; no second actor is required.
  'boarding.diet_limit.declare',
  'boarding.diet_limit.list',
  'boarding.diet_limit.withdraw',
  // Amendment 6: these ten exact machine triggers involve no human requesting actor.
  'scheduler.jobs.drain',
  'scheduler.payments.cleanup',
  'scheduler.subscriptions.lifecycle',
  'scheduler.events.retention',
  'scheduler.communication.outbox',
  'scheduler.principals.exit_fence',
  'scheduler.exports.generate',
  'scheduler.communication.evidence_expiry',
  'scheduler.audit.integrity',
  'scheduler.attendance.notice_dispatch',
  // SEC-090/092: read-only lockout disclosure; no second mutation actor.
  'security.lockouts.read',
  // Grant-only teacher by-id assessment read: read-only; no second actor.
  'assessments.assessment.read',
  // Feature 09 inbox: the caller's own notification rows; no second actor.
  'notification.inbox.list',
  'notification.inbox.unread-count',
  'notification.inbox.mark-read',
  // Supporting read of a screen: read-only; no second actor.
  // Class form supporting reads: read-only; no second actor.
  'classes.class_form.class_list',
  'classes.class_form.grade_level_list',
  // Learner batches: one school administrator's own intake run.
  'enrolment.batch.create',
  'enrolment.batch.commit',
  'enrolment.batch.cancel',
  'enrolment.batch.item.supersede',
  'enrolment.batch.read',
  'enrolment.batch.item.list',
  // Supporting reads of screens: read-only; no second actor.
  'academic.assessment_definition.list',
  'academic.assessment_assignment.list_mine',
  'assessments.assessment.list',
  // Supporting read of a screen: read-only; no second actor.
  'publication.grade.review_queue.read',
  // Supporting read of a screen: read-only; no second actor.
  // Supporting read of a screen: read-only; no second actor.
  'academic.assessment_assignment.list_school',
  // Supporting read of a screen: read-only; no second actor.
  'academic.level_structure.list',
  // Supporting read of a screen: read-only; no second actor.
  // STRUCT-SUBJ-002: publication alone is the second person's act.
  'academic.subject_catalogue.draft',
  'academic.subject_catalogue.draft_list',
  'academic.subject.list',
  // Supporting read of a screen: read-only; no second actor.
  // Supporting read of a screen: read-only; no second actor.
  // Supporting read of a screen: read-only; no second actor.
  'students.picker.list',
  // Calls of the academic set-up and role-grant screens: each names one actor
  // (PROVISIONAL: a policy signer may be its drafter; no spec asks for two).
  'publication.policy.template.read',
  'publication.policy.draft.read',
  'publication.policy.draft.create',
  'classes.class.read',
  'identity.session.principal.revoke_all',
  'meta.health.liveness',
  'meta.health.readiness',
  'meta.version_policy.check',
  'public.lead.contact_submit',
  'auth.bff.web_session_login',
  // A5 setup accepts only the invitation's own claim subject; not maker/checker.
  'auth.bff.setup_complete',
  'auth.bff.web_session_status',
  // BP-SESSION-CREATE-001: feature-42-web-native-credentials.md:100,174-179
  // and FIRST_SCHOOL_PORTAL_V1.md:94 bind live authority to the own session;
  // these two shell prerequisites only read it, with no second actor.
  'identity.self.roles.read',
  'identity.self.password_status.read',
  'identity.self.profile.read',
  'identity.self.capabilities.read',
  'auth.bff.web_session_refresh',
  'auth.bff.web_session_logout',
  // Amendment 4 OD-RUNTIME-4: purpose-bound prerequisites and platform
  // accountability do not prescribe distinct requesting/signing principals.
  'auth.bff.web_session_elevate',
  'auth.bff.web_session_mfa_challenge',
  'auth.bff.web_session_mfa_verify',
  // SEC-127: self-service factor custody; no distinct second principal.
  'auth.bff.web_session_mfa_factors',
  'auth.bff.web_session_mfa_enroll',
  'auth.bff.web_session_mfa_replace',
  'platform.tenant.provision',
  // First-school activation: one saas.activate platform operator with AAL2 step-up;
  // offer authoring/approval are separate operations, no second principal here.
  'platform.tenant.activation_offers_read',
  'platform.tenant.subscription_activate',
  // Feature 30 FR-052: a read; it writes nothing and names no second actor.
  'profile.claims.tenant_read',
  // Feature 08 FR-013: list reads of the operator screens; no second actor.
  'profile.operator_choices.schools',
  'profile.operator_choices.profiles',
  'profile.operator_choices.cohorts',
  'release.cohort_membership.signed_change_list',
  // BP-TENANT-RESTRICT-001: feature-36-tenancy-lifecycle.md:99,199,228-229
  // and FIRST_SCHOOL_PORTAL_V1.md:89 name separate operator transitions,
  // not separate principals. The lift's distinct grant is not a second actor.
  'platform.tenant.restrict',
  'platform.tenant.restriction_lift',
  // BP-OPS-SIGNAL-001: feature-08-cohort-profiles.md:74,154,185-186 and
  // FIRST_SCHOOL_PORTAL_V1.md:133: redacted read, not inventory approval
  // or the manifest author/approver separation at feature-08:157.
  'operations.signal.journey.read',
  'release.authority.admit_artifact',
  'release.authority.admit_profile',
  'release.authority.change_cohort',
  'release.authority.transition',
  'release.authority.recover',
  'release.authority.lookup',
  'auth.oauth.provider_callback',
  'communication.capability.self.read',
  'communication.dispatch.accept',
  'release.control.activate_manifest',
  'release.control.rollback_manifest',
  'release.control.emergency_disable',
  'release.control.list_receipts',
  'sync.reconciliation.conflict_read',
  'finance.supplier.list',
  'finance.purchase.list',
  'finance.settlement.get',
  // Feature 21 P3-34: two reads, no second actor.
  'guardian.review.list',
  'guardian.access.paused.list',
  'finance.correction.list',
  'finance.reversal.list',
  'finance.correction.get',
  'finance.report.view',
  'finance.export.generate',
  'finance.export.retrieve',
  'finance.export.revoke',
  'finance.plan_agreement.missed',
  'finance.plan_referral.revoke',
  'finance.plan_referral.read',
  'aid.credit.apply',
  'aid.award.sponsor_link',
  'aid.award.sponsor_link_revoke',
  'aid.credit.sponsor_read',
  'finance.fee_item.supersede',
  'finance.obligation.batch.create',
  'finance.obligation.batch.resume',
  'finance.settlement.allocate',
  'finance.provider.initiate',
  'finance.provider.reconcile',
  'finance.due_policy.record',
  'finance.provider.callback',
  'publication.grade.published.read',
  // Reason: the draft.assessments read below, of the grade chain
  // member (76c8b93981), one actor. Ledger BM-172.
  // Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  'publication.grade.awaiting.read',
  'publication.grade.history.read',
  'publication.grade.draft.cohort.read',
  'publication.grade.draft.assessments.read',
  // BP-ASSESSMENT-POLICY-001: feature-02-academic-structure.md:18,149,153
  // names the school administrator's policy reads; :485-488 separates policy
  // publication from grade effects, not from a second read actor. This current
  // signed-policy read has no approval/signing effect or distinct-principal duty.
  'publication.policy.current.read',
  'enrolment.batch.options.read',
  'identity.invitation.issue',
  'identity.invitation.revoke',
  'identity.invitation.reissue',
  'identity.recovery_link.issue',
  'access.role_grant.revoke',
  // The school's own list of its named approvers; a read, no second actor.
  'access.named_approver.read',
  // Feature 30 FR-095 to FR-097: the named grant screen only reads.
  // Reason: the rows of the named grant reads member (4c4af65916). Ledger BM-172.
  // Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  'access.school_capability.catalogue.read',
  'access.school_capability.grant.read',
  'access.school_capability.grantee.read',
  'academic.calendar.draft',
  'academic.year.create',
  // FR-005.b choice lists: reads, no second actor.
  'academic.year.choices_read',
  'academic.assignment.staff_choices_read',
  'academic.calendar.publish',
  'academic.level_structure.create',
  'academic.level_structure.supersede',
  'academic.level_structure.in_force',
  'academic.subject.create',
  'academic.subject.supersede',
  'academic.subject.archive',
  'academic.subject.in_force',
  // Feature 24 LG-6 and LG-7: effect-free reads, no second actor.
  'academic.level_structure.read',
  'academic.subject.read',
  'academic.locale_policy.read',
  // Feature 24 SV-4: the school list of published schema choices; a read.
  'locale.schema_variant.in_force_list',
  // BP-LEARNER-ONBOARD-001 names one school administrator, no second actor.
  'learner.onboard.create',
  'academic.cohort.publish',
  'academic.cohort.supersede',
  'academic.assignment.assign',
  'academic.assignment.supersede',
  'academic.assignment.end',
  // The read of who may be assigned; a read, no second actor.
  // Ledger BM-147. Review file: merge-receipts/verifier-assign-holder-0ad48d5fce.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  'timetable.assignable_teacher.list',
  // Feature 31 FR-001: the reads behind the academic setup screens, and the
  // class teacher of a section (one administrator act, no second actor).
  // Reason: rows of members reads 2b (87a23b6c71) and class teacher
  // (edb1da921a). Ledger BM-172.
  // Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  'academic.assignment.staff_choices',
  'academic.calendar.list',
  'academic.calendar.validation',
  'academic.cohort.list',
  'academic.assignment.list',
  'academic.class_teacher.list',
  'academic.class_teacher.assign',
  'academic.class_teacher.clear',
  'enrolment.prerequisite-policy.draft',
  'enrolment.prerequisite-policy.publish',
  'enrolment.prerequisite.authorize',
  'enrolment.membership.create',
  // A draft is published by another person (the publish row); a read.
  'enrolment.cohort_section_link.draft',
  'enrolment.cohort_section_link.list',
  'enrolment.cohort_section_link.section_options',
  'enrolment.existing_batch.validate',
  'enrolment.existing_batch.commit',
  'enrolment.existing_batch.read',
  'enrolment.existing_batch.items',
  'enrolment.existing_batch.cancel',
  'progression.enrolment.withdraw',
  'attendance.policy.draft',
  'attendance.policy.publish',
  'attendance.session.open',
  'attendance.session.commit',
  'attendance.mark.correct',
  'attendance.policy.list',
  'attendance.policy.current',
  'attendance.commit.read',
  // A read with no approver of its own (feature 31 FR-047). Ledger BM-128;
  // review merge-receipts/verifier-class-list-b1381a0371.json; supervisor
  // ruling 2026-12-23, owner confirms before main.
  'attendance.class.markable_list',
  'attendance.session.list',
  'attendance.session.read',
  'attendance.session.roster',
  'academic.assessment_definition.define',
  'academic.assessment_definition.change',
  'publication.grade.submit',
  'publication.grade.correct',
  'publication.grade.withdraw',
  'publication.grade.draft.save',
  'legacy.sync.table_push',
  'legacy.sync.record_create',
  'legacy.sync.record_update',
  'legacy.sync.record_delete',
  'legacy.sync.offline_pack',
  'timetable.version.list',
  'timetable.version.deliveries_read',
  'timetable.version.current_read',
  'timetable.policy.create',
  'timetable.policy.current_read',
  'timetable.utilization.read',
  ...TIMETABLE_SINGLE_ACTOR_BY_DOCUMENTS,
  // A policy draft takes effect only on another person's approval; two reads.
  'progression.policy.version.draft',
  'progression.policy.versions.list',
  'progression.policy.version.read',
  // A reference grants nothing until a policy citing it is approved.
  'progression.policy.reference.add',
  'progression.policy.references.list',
  // Wiring wave a2: read-only lists, no second actor.
  'university.programme.draft_list',
  'university.programme.list',
  'analytics.participation_definition.draft_list',
  'analytics.participation_definition.version_list',
  // asset.alert.list is an advisory-only read, with no second-actor duty.
  'asset.alert.list',
  // FR-012 quarantines one expired lot; it names no approving second actor.
  'asset.stock.lot.quarantine_expired',
  // Wave a1: one actor drafts or reads.
  'staffing.department_membership.version.draft',
  'staffing.department_membership.version.list',
  'staffing.subject_assignment.version.draft',
  'staffing.subject_assignment.version.list',
  // P5-44 set-up and country profile rows: one actor (same receipt).
  'institution.operation_access.read',
  'institution.policy_draft.read',
  'institution.policy_draft.save',
  'institution.policy_version.list',
  'institution.setup.create',
  'institution.taxonomy_draft.read',
  'institution.taxonomy_draft.save',
  'institution.taxonomy_version.list',
  'settings.country_profile.list',
  'settings.country_profile.select',
  'settings.country_profile.selection_read',
  'settings.country_profile.version_read',
  'settings.labels.manage',
  'settings.locale.contact_check',
  'settings.locale.name_check',
  'institution.milestone_definition.version.draft',
  'institution.milestone_definition.version.list',
  'learner.achievement_record.version.draft',
  'learner.certificate_record.version.draft',
  'learner.team_membership_record.version.draft',
  'learner.record.version.list',
  // J145/J146: neither drafts nor reads confer access; publication does.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'lms.access.draft',
  'lms.access.list',
  // J143/J144/J190: reads; they confer nothing.
  // Review file: merge-receipts/verifier-codex-old-governance-land.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  'lms.governance.record.sources',
  'lms.governance.record.history',
  // J158/J159 read only: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'tertiary.registration_rules.history',
  // J071: reads, and a learner's writes on their own record only. No accepted
  // review on file; ledger BM-402.
  'tertiary.registration.evaluate',
  'tertiary.registration.own_evaluate',
  'tertiary.registration.own_submit',
  'tertiary.registration.own_withdraw',
  'tertiary.registration.choices',
  // J073 transcript reads. No accepted review on file; ledger BM-402.
  'tertiary.transcript.own_read',
  'tertiary.transcript.read',
  'tertiary.transcript_copy.read',
  // Wave c2 assignment history: reads by the school-named approver.
  'boarding.welfare_assignments.history',
  'boarding.placement_assignments.history',
  'staff.hr_assignments.history',
  // Wiring wave b: reads, one appointed publication and the two refusal-only routes.
  'security.entry_procedure.draft.read',
  'security.entry_procedure.version.read',
  'security.entry_procedure.in_force.read',
  'security.retention_policy.draft.read',
  'security.retention_policy.version.read',
  'security.retention_policy.in_force.read',
  'facility.workorder_type.publish',
  // FR-017: two-person rule of the draft publication is the service's own
  // author refusal, proven in security-appointments.J132-J133.http.spec.ts.
  'facility.workorder_type.draft.create',
  'facility.workorder_type.draft.publish',
  'facility.workorder_type.draft.read',
  'facility.workorder_type.read',
  // Ledger BM-242: a list read, no second actor.
  'facility.workorder.read',
  'security.round.assignment.officer_choices',
  'security.round.assignment.round_choices',
  'security.round.school.read',
  'security.round.school.record',
  'facility.workorder.safety.read',
  'security.round.assignment.read',
  'audit.operation_evidence.read',
  'reportcard.delivery.policy.draft.read',
  'reportcard.delivery.policy.version.read',
  'reportcard.delivery.observation.read',
  'offline.boundary.manifest.publish',
  'sync.retained_report.create',
  // Feature 17 employment records. Ledger BM-242.
  // Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'employment.record.choices_read',
  'employment.record.create',
  'employment.record.duplicate_list',
  'employment.record.exit_schedule',
  'employment.record.link_list',
  'employment.record.link_proposal_list',
  'employment.record.link_record',
  'employment.record.list',
  'employment.record.partition_read',
  'employment.record.partition_write',
  'employment.record.read',
  'employment.record.version',
  // A hire grants nothing and names no second actor (feature 17 D17-HIRE-005).
  // Ledger BM-070. Review file: merge-receipts/verifier-projection-follow-ups-645b28868a.json
  // supervisor ruling 2026-12-23, owner confirms before main
  'employment.existing_member.candidates.read',
  'employment.existing_member.hire',
  // BM-242: pin school research routes pending registration, not release.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  // Feature 77 FR-029..FR-031: drafting and reading name no second actor.
  'university.research_policy.draft',
  'university.research_policy.read',
  'university.research_policy.list_drafts',
  'university.research_policy.current',
  'university.research_policy.version',
  'university.research_decision.read',
  'university.research_decision.version',
  'university.research_decision.list',
  'university.research_decision.list_choices',
  // Feature 77 FR-033 / FR-034: declaring and reading name no second actor.
  'university.research_supervisor.projects',
  'university.research_supervisor.assignments',
  'university.research_qualifications.list',
  'university.research_conflicts.record',
  'university.research_conflicts.list',
  'university.research_supervisor.choices',
  // Feature 32 staff routes (PROVISIONAL): each entry's text names one stored
  // grant and no second person. Whether a publication or an offer needs two
  // people is an owner question.
  'recruitment.staff.accommodation.record',
  'recruitment.staff.appeal.list',
  'recruitment.staff.appeal.record',
  'recruitment.staff.application.completeness',
  'recruitment.staff.application.correct',
  'recruitment.staff.application.inbox',
  'recruitment.staff.application.packet',
  'recruitment.staff.application.submit',
  'recruitment.staff.application.withdraw',
  'recruitment.staff.assessment.record',
  'recruitment.staff.candidate.list',
  'recruitment.staff.check.dispute',
  'recruitment.staff.check.dispute_resolve',
  'recruitment.staff.check.list',
  'recruitment.staff.check.record',
  'recruitment.staff.conversion.abandon',
  'recruitment.staff.conversion.complete',
  'recruitment.staff.decision.record',
  'recruitment.staff.offer.accept',
  'recruitment.staff.offer.deliver',
  'recruitment.staff.offer.intent_read',
  'recruitment.staff.offer.issue',
  'recruitment.staff.offer.list',
  'recruitment.staff.offer.reject',
  'recruitment.staff.offer.withdraw',
  'recruitment.staff.policy.draft',
  'recruitment.staff.policy.list',
  'recruitment.staff.policy.publish',
  'recruitment.staff.requisition.checklist',
  'recruitment.staff.requisition.draft',
  'recruitment.staff.requisition.edit',
  'recruitment.staff.requisition.list',
  'recruitment.staff.requisition.publish',
  'recruitment.staff.requisition.review_status',
  'recruitment.staff.requisition.supersede',
  // Platform pricing: one operator drafts or reads; the approvals are above.
  'platform.pricing.version.list',
  'platform.pricing.version.in_force_read',
  'platform.pricing.version.draft',
  'platform.pricing.school_offer.draft',
  // J203, BM-242: single-actor retention. Review: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'sync.retained_report.create',
  'sync.retention_rule.state',
  'sync.retention_rule.draft',
  'sync.retention_rule.terminate',
  'sync.retained_report.list',
  'sync.retained_report.read',
  // FR-025 AC13: one named manager, no approval or publication step.
  'academic.structure.faculties', // Read the school's faculty choices.
  'academic.structure.departments', // Read its department choices.
  'academic.structure.manage', // Create a faculty, not appoint its dean.
  'academic.structure.faculty_rename', // Change the name, not the dean.
  'academic.structure.department_create', // Add a unit, not a chair.
  'academic.structure.department_rename', // Change the name, not the chair.
  'academic.structure.department_end', // Delete an empty unit only.
  // Feature 88 FR-025 reads: the text names no second person.
  'university.course.list',
  'university.course.draft_list',
  'university.course.department_list',
  // Feature 88 FR-025: the author alone takes back an unpublished draft.
  'university.course.draft_discard',
  // Record screens: one actor reads the choices of their own school.
  'school.record_choices.read',
  // Plan features: one operator drafts or reads; publishing is above.
  // J111 (ledger BM-346). Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'platform.feature_catalogue.list',
  'platform.feature_catalogue.draft',
  'platform.plan_entitlements.list',
  'platform.plan_entitlements.choices',
  'platform.plan_entitlements.read',
  'platform.plan_entitlements.draft',
  // The owner's read of the own contract.
  'owner.billing.contract_read',
  // Lanes 4 join: one actor. Owner-only, one roster entry or one named capability; no second actor in the text.
  'organization.school.create',
  'organization.school.rename',
  'organization.school.archive',
  'organization.school.move',
  'organization.school.topology_read',
  'organization.staff.transfer',
  'organization.staff.transfer_candidates_read',
  'access.duty_rules.platform.draft_list',
  'access.duty_rules.platform.draft',
  'access.duty_rules.school.draft_list',
  'access.duty_rules.school.draft',
  'security.release_evidence.record',
  'profile.cells.draft',
  'profile.cells.draft_list',
  'profile.cells.publication_list',
  'release.cohort_membership.draft',
  'release.cohort_membership.draft_list',
  'release.cohort_membership.version_list',
  'communication.audience.draft',
  'communication.audience.draft_list',
  // J009 (BM-242): one actor each; no second person is named in the text.
  'communication.audience.candidates.list',
  'communication.recipient_link.list',
  'communication.audience.conversation_candidates',
  'communication.recipient_link.establish',
  'communication.recipient_link.change',
  'communication.recipient_link.check',
  'communication.recipient_link.learner_candidates',
  'communication.recipient_link.guardian_candidates',
  'communication.audience.draft_member_list',
  'communication.audience.list',
  'communication.quiet_hours.draft',
  'communication.quiet_hours.draft_list',
  'communication.quiet_hours.list',
  'saas.catalog.offer_list',
  'profile.claims.check',
  'profile.budget.record',
  'release.manifest.read',
  'release.cohort.read',
  'platform.tenant.cancel',
  'tenant.lifecycle.read',
  'tenant.slug.claim',
  'tenant.domain.claim',
  'platform.tenant.delete',
  // Feature 36 FR-017b AC3: single-owner acts, not approvals.
  'tenant.cancellation.read',
  'tenant.slug.read',
  'tenant.domain.read',
  'tenant.slug.confirm',
  'tenant.slug.release',
  'tenant.domain.verify',
  'tenant.domain.rotate',
  'tenant.domain.remove',
  // J056, J076, J082 (ledger BM-242): reads only; no record is changed and no
  // second actor is named.
  // Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'finance.payment_status.list',
  'finance.payment_status.read',
  'employment.exit.read',
  'employment.exit_subject.list',
  'platform.performance.read',
  'platform.performance.database_size_read',
  // Feature 30 AS-GL1 to AS-GL4 (brief b0101): one school's grade-level reads
  // and upkeep, and the screen's own client audit event; no text names a second
  // actor (a grade level is not a publication).
  // Review file: no accepted review on file.
  // supervisor ruling 2026-12-23, owner confirms before main
  'academic.grade_level.add',
  'academic.grade_level.delete',
  'academic.grade_level.list',
  'academic.grade_level.read',
  'academic.grade_level.schools',
  'academic.grade_level.update',
  'security.client_event.record',
  // Features 55 and 56: one actor reads, or reconciles by provider status; the
  // routes name no second actor and never initiate an effect.
  // no accepted review on file;
  // supervisor ruling 2026-12-23, owner confirms before main.
  'ops.signals.read',
  'provider.callback.receipt.list',
  'api.replay.effect.indeterminate_list',
  'provider.callback.receipt.read',
  'provider.callback.reconcile',
  'api.replay.status.read',
  'api.replay.effect.reconcile',
];

describe('PREFLIGHT G1.6 separation-of-duty census', () => {
  const dutyById = new Map(
    RELEASE_CATALOGUE_ENTRIES.map((e) => [
      e.catalogue_operation_id,
      e.duty_separation,
    ]),
  );
  const classified = [
    ...TWO_ACTOR_ENTRIES.map((row) => row.id),
    ...FINDINGS.map((row) => row.id),
    ...SINGLE_ACTOR_ENTRIES,
  ];

  it('classifies every catalogue entry exactly once', () => {
    const catalogueIds = RELEASE_CATALOGUE_ENTRIES.map(
      (e) => e.catalogue_operation_id,
    );
    expect(new Set(classified).size).toBe(classified.length);
    expect([...classified].sort()).toEqual([...catalogueIds].sort());
  });

  it('gives every classified entry a duty-separation text on the entry', () => {
    const withoutText = classified.filter(
      (id) => (dutyById.get(id) ?? '').length === 0,
    );
    expect(withoutText).toEqual([]);
  });

  it('gives every two-actor entry at least one proving test path', () => {
    const provenWithoutProof = TWO_ACTOR_ENTRIES.filter(
      (row) => row.proofs.length === 0,
    ).map((row) => row.id);
    expect(provenWithoutProof).toEqual([]);
  });

  it('NOT_PROVEN timetable capability separation is not distinct-principal separation', () => {
    const request = {
      user: { sub: ACTOR, tenant_id: TENANT },
      authorizedRoleRows: [
        { role: UserRole.DEPUTY_ACADEMICS, organization_id: ORG },
        { role: UserRole.PRINCIPAL, organization_id: ORG },
      ],
    };
    const guard = new TimetableCapabilityGuard(new Reflector(), {
      ...TIMETABLE_CAPABILITY_GRANTS_DENY_ALL,
      [TIMETABLE_CAPABILITY.DRAFT]: [UserRole.DEPUTY_ACADEMICS],
      [TIMETABLE_CAPABILITY.PUBLISH]: [UserRole.PRINCIPAL],
    });
    const draft = guard.canActivate(
      new ExecutionContextHost(
        [request],
        TimetableVersionDraftController,
        TimetableVersionDraftController.prototype.create,
      ),
    );
    const publish = guard.canActivate(
      new ExecutionContextHost(
        [request],
        TimetableVersionPublishController,
        TimetableVersionPublishController.prototype.publish,
      ),
    );
    expect(draft).toBe(true);
    expect(publish).toBe(true);
    process.stdout.write(
      `SOD PROBE: principal=${request.user.sub} draft=${draft} publish=${publish}; distinct-principal denial absent\n`,
    );
    expect(
      TWO_ACTOR_ENTRIES.filter((row) => row.id.startsWith('timetable.')),
    ).toEqual([]);
    const unproved = FINDINGS.filter((row) => row.id.startsWith('timetable.'));
    expect(unproved.map((row) => row.id).sort()).toEqual(
      [
        'timetable.draft.create',
        'timetable.draft.publish',
        'timetable.version.exception_record',
      ].sort(),
    );
    for (const row of unproved) {
      expect(row.note).toContain('CAPABILITY_SEPARATION_ONLY');
      expect(row.note).toContain('NOT_PROVEN');
      expect(row.note).toContain(
        'no approved timetable policy requires distinct author/requester and publisher/approver principals; no authoritative request/approve scenario rejects the same principal holding both capabilities',
      );
    }
  });

  it('keeps a timetable entry single-actor only while its duty text names no second actor', () => {
    const texts = TIMETABLE_SINGLE_ACTOR_BY_DOCUMENTS.map((id) => [
      id,
      dutyById.get(id) ?? '',
    ]);
    // A read is read-only; withdrawal only refuses to publish. A text that
    // starts to name a second actor (approver, reviewer, distinct) reopens it.
    expect(
      texts.filter(
        ([, text]) =>
          !(text.startsWith('read-only') || text.includes('cannot publish')) ||
          /approv|review|distinct|differ|same principal/i.test(text),
      ),
    ).toEqual([]);
    expect(
      FINDINGS.filter((row) =>
        (TIMETABLE_SINGLE_ACTOR_BY_DOCUMENTS as readonly string[]).includes(
          row.id,
        ),
      ),
    ).toEqual([]);
  });

  it('prints the open findings without failing on them', () => {
    process.stdout.write(
      `G1.6 separation-of-duty FINDINGS (${FINDINGS.length}):\n${FINDINGS.map(
        (row) => `  ${row.id}: ${row.note}`,
      ).join('\n')}\n`,
    );
    expect(FINDINGS.filter((row) => row.note.length === 0)).toEqual([]);
  });
});
