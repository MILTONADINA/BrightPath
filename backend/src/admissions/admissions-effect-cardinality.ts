/**
 * FR-019 (features/feature-04-admissions.md) and API-OP-AC-001
 * (docs/architecture/specs/API_DESIGN_SPEC.md): every admissions operation
 * declares its effect cardinality. The declaration is keyed by
 * `Controller.handler`, so the route inventory test
 * (`fr-019-whole-row-mutation-inventory.spec.ts`) can reject a route that is
 * missing here, a declaration for a route that no longer exists, and a
 * mutating route declared anything other than ZERO_OR_ONE.
 *
 * - NONE: a read; it creates no durable effect.
 * - ZERO_OR_ONE: one request, under one intent_id and Idempotency-Key, commits
 *   at most one effect; a replay returns it and a changed body is refused.
 * - ZERO_OR_ONE_PER_ITEM: a scheduled job; each due item (offer or notice)
 *   receives at most one effect however often the job runs (FR-010, FR-021).
 *
 * The pre-authentication lead route (`AdmissionsLeadPublicController.submit`)
 * is ZERO_OR_ONE by the stored contact digest rather than a key (FR-020).
 */
export type AdmissionsEffectCardinality =
  'NONE' | 'ZERO_OR_ONE' | 'ZERO_OR_ONE_PER_ITEM';

export const ADMISSIONS_EFFECT_CARDINALITY: Readonly<
  Record<string, AdmissionsEffectCardinality>
> = {
  'AdmissionsAppealController.fileAppeal': 'ZERO_OR_ONE',
  'AdmissionsAppealController.resolveAppeal': 'ZERO_OR_ONE',
  'AdmissionsApplicationReadController.list': 'NONE',
  'AdmissionsApplicationReadController.get': 'NONE',
  'AdmissionsApplicationReadController.reviewPacket': 'NONE',
  'AdmissionsCapacityController.reserve': 'ZERO_OR_ONE',
  'AdmissionsCorrectionController.correctApplication': 'ZERO_OR_ONE',
  'AdmissionsDecisionController.recordDecision': 'ZERO_OR_ONE',
  'AdmissionsEvidenceItemController.reserve': 'ZERO_OR_ONE',
  'AdmissionsEvidenceItemController.confirmReceipt': 'ZERO_OR_ONE',
  'AdmissionsEvidenceItemController.verify': 'ZERO_OR_ONE',
  'AdmissionsEvidenceController.requestEvidence': 'ZERO_OR_ONE',
  'AdmissionsExpiryCronController.run': 'ZERO_OR_ONE_PER_ITEM',
  'AdmissionsLeadHistoryController.history': 'NONE',
  'AdmissionsLeadPublicController.submit': 'ZERO_OR_ONE',
  'AdmissionsLeadController.list': 'NONE',
  'AdmissionsLeadController.recordFollowUp': 'ZERO_OR_ONE',
  'AdmissionsLeadController.convert': 'ZERO_OR_ONE',
  'AdmissionsOfferResponseController.respond': 'ZERO_OR_ONE',
  'AdmissionsOfferController.issueOffer': 'ZERO_OR_ONE',
  'AdmissionsOutboxRelayCronController.run': 'ZERO_OR_ONE_PER_ITEM',
  'AdmissionsReviewController.recordReview': 'ZERO_OR_ONE',
  'AdmissionsWithdrawalController.withdraw': 'ZERO_OR_ONE',
};
