import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';

/**
 * Separation-of-duty census (PREFLIGHT G1.6), runtime form. Every release
 * catalogue entry is classified exactly once below:
 *   - TWO_ACTOR_ENTRIES: the entry's duty-separation text names two distinct
 *     actors; each row lists the existing spec files that prove the rule.
 *   - SINGLE_ACTOR_ENTRIES: the text names no second actor that must differ.
 *   - FINDINGS: a two-actor rule whose proof is open or unlocated. Printed by
 *     the test, not failed on, so each stays visible until it is closed.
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
const ROLE_GRANT_PROOFS = [
  'src/auth/role-grants/capped-grant-read-none-decisions.spec.ts',
  'src/auth/role-grants/role-catalogue.LB-06-F04-F06.spec.ts',
] as const;

/** Entries whose duty-separation text names two distinct actors, with proofs. */
const TWO_ACTOR_ENTRIES: readonly TwoActorRow[] = [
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
  { id: 'access.role_grant.issue', proofs: ROLE_GRANT_PROOFS },
];

/** Two-actor rules whose proof is open or not yet located. Printed, not failed. */
const FINDINGS: readonly FindingRow[] = [
  {
    id: 'release.control.admit_manifest',
    note: 'FINDING manifest signers are not compared with the admitting operator: admit (src/release-control/release-control.service.ts:53) passes actorUserId only into the receipt (:74), and checkSignatures (src/common/release-manifest-validation.helper.ts:296) never receives it; the root clause is enforced at src/common/release-manifest-validation.helper.ts:211',
  },
  {
    id: 'finance.collection_policy.prepare',
    note: 'FINDING no catalogued operation approves a collection policy; the rule names an approver that does not exist (src/finance-adjustments/finance-policies.controller.ts:73 is the only collection-policy route)',
  },
];

/** Entries whose duty-separation text does not name two distinct actors. */
const SINGLE_ACTOR_ENTRIES: readonly string[] = [
  'meta.health.liveness',
  'meta.health.readiness',
  'meta.version_policy.check',
  'public.lead.contact_submit',
  'auth.bff.web_session_login',
  'auth.bff.web_session_status',
  'auth.bff.web_session_refresh',
  'auth.bff.web_session_logout',
  'auth.oauth.provider_callback',
  'release.control.activate_manifest',
  'release.control.rollback_manifest',
  'release.control.emergency_disable',
  'release.control.list_receipts',
  'sync.reconciliation.conflict_read',
  'finance.settlement.get',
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
  'publication.grade.history.read',
  'publication.grade.draft.cohort.read',
  'enrolment.batch.options.read',
  'identity.invitation.issue',
  'identity.invitation.revoke',
  'access.role_grant.revoke',
  'academic.calendar.draft',
  'academic.calendar.publish',
  'academic.level_structure.create',
  'academic.level_structure.supersede',
  'academic.level_structure.in_force',
  'academic.subject.create',
  'academic.subject.supersede',
  'academic.subject.archive',
  'academic.subject.in_force',
  'academic.cohort.publish',
  'academic.cohort.supersede',
  'academic.assignment.assign',
  'academic.assignment.supersede',
  'academic.assignment.end',
  'enrolment.membership.create',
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
  'academic.assessment_definition.define',
  'academic.assessment_definition.change',
  'publication.grade.submit',
  'publication.grade.correct',
  'publication.grade.withdraw',
  'legacy.sync.table_push',
  'legacy.sync.record_create',
  'legacy.sync.record_update',
  'legacy.sync.record_delete',
  'legacy.sync.offline_pack',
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

  it('prints the open findings without failing on them', () => {
    process.stdout.write(
      `G1.6 separation-of-duty FINDINGS (${FINDINGS.length}):\n${FINDINGS.map(
        (row) => `  ${row.id}: ${row.note}`,
      ).join('\n')}\n`,
    );
    expect(FINDINGS.filter((row) => row.note.length === 0)).toEqual([]);
  });
});
