/**
 * Catalogue rows of the staff recruitment routes (feature 32), all DISABLED:
 * listing is not enabling. No row has a boot rule and no release profile names
 * the requirement, so a release-restricted runtime refuses each route until the
 * owner registers it and a signed manifest lists it. The public applicant route
 * has no row. release-catalogue.entries.ts carries the same function, because
 * the build checks evaluate that file alone; the spec beside this file keeps the
 * two equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

function recruitmentStaffEntries(): CatalogueEntry[] {
  // PENDING REGISTRATION (ledger BM-242): no register row names operating the
  // recruitment routes, and the six recruitment rows are on no release list.
  // [operation, route, capability, second factor, purpose]
  const routes: readonly [string, string, string, boolean, string][] = [
    [
      'policy.draft',
      'POST policies',
      'recruitment.policy.manage',
      true,
      'draft a recruitment policy',
    ],
    [
      'policy.publish',
      'POST policies/:id/publish',
      'recruitment.policy.manage',
      true,
      'publish one recruitment policy draft',
    ],
    [
      'requisition.draft',
      'POST requisitions',
      'recruitment.requisition.publish',
      true,
      'draft a requisition',
    ],
    [
      'requisition.edit',
      'PATCH requisitions/:id',
      'recruitment.requisition.publish',
      true,
      'edit a draft requisition',
    ],
    [
      'requisition.publish',
      'POST requisitions/:id/publish',
      'recruitment.requisition.publish',
      true,
      'publish one requisition',
    ],
    [
      'requisition.supersede',
      'POST requisitions/:id/supersede',
      'recruitment.requisition.publish',
      true,
      'supersede a published requisition',
    ],
    [
      'requisition.checklist',
      'GET requisitions/:id/checklist',
      'recruitment.requisition.publish',
      true,
      'read the publication checklist',
    ],
    [
      'requisition.review_status',
      'GET requisitions/:id/review-status',
      'recruitment.requisition.publish',
      true,
      'read the review status',
    ],
    [
      'application.submit',
      'POST requisitions/:id/applications',
      'recruitment.application.review',
      false,
      'record an application received by staff',
    ],
    [
      'application.correct',
      'POST applications/:id/corrections',
      'recruitment.application.review',
      false,
      'record an application correction',
    ],
    [
      'application.withdraw',
      'POST applications/:id/withdrawals',
      'recruitment.application.review',
      false,
      'record an applicant withdrawal',
    ],
    [
      'application.packet',
      'GET applications/:id/packet',
      'recruitment.application.review',
      false,
      'read the reviewer packet',
    ],
    [
      'application.completeness',
      'GET applications/:id/completeness',
      'recruitment.application.review',
      false,
      'read factual completeness',
    ],
    [
      'assessment.record',
      'POST applications/:id/assessments',
      'recruitment.interview.score',
      false,
      'record an interview assessment',
    ],
    [
      'accommodation.record',
      'POST applications/:id/accommodations',
      'recruitment.interview.score',
      false,
      'record an interview accommodation',
    ],
    [
      'check.record',
      'POST applications/:id/checks',
      'recruitment.check.manage',
      false,
      'record a background check',
    ],
    [
      'check.dispute',
      'POST applications/:id/checks/:checkId/disputes',
      'recruitment.check.manage',
      false,
      'record a check dispute',
    ],
    [
      'check.dispute_resolve',
      'POST applications/:id/checks/:checkId/dispute-resolutions',
      'recruitment.check.manage',
      false,
      'resolve a check dispute',
    ],
    [
      'decision.record',
      'POST applications/:id/decisions',
      'recruitment.decision.record',
      true,
      'record the human hiring decision',
    ],
    [
      'appeal.record',
      'POST decisions/:id/appeals',
      'recruitment.application.review',
      false,
      'record an appeal of a decision',
    ],
    [
      'offer.issue',
      'POST offers',
      'recruitment.offer.issue',
      true,
      'issue one offer version',
    ],
    [
      'offer.accept',
      'POST offers/:id/accept',
      'recruitment.offer.issue',
      true,
      'record the candidate acceptance',
    ],
    [
      'offer.reject',
      'POST offers/:id/reject',
      'recruitment.offer.issue',
      true,
      'record the candidate rejection',
    ],
    [
      'offer.withdraw',
      'POST offers/:id/withdraw',
      'recruitment.offer.withdraw',
      true,
      'withdraw an issued offer',
    ],
    [
      'offer.intent_read',
      'GET offers/intents/:intentId',
      'recruitment.offer.issue',
      true,
      'reconcile an offer act by its intent',
    ],
    [
      'offer.deliver',
      'POST offers/:id/deliveries',
      'recruitment.offer.issue',
      true,
      'record an offer delivery',
    ],
    [
      'conversion.complete',
      'POST offers/:id/conversion',
      'recruitment.conversion.complete',
      true,
      'turn an accepted offer into one employment record',
    ],
    [
      'conversion.abandon',
      'POST offers/:id/conversion/abandon',
      'recruitment.conversion.complete',
      true,
      'abandon a conversion',
    ],
    [
      'policy.list',
      'GET policies',
      'recruitment.policy.manage',
      true,
      'list recruitment policy versions',
    ],
    [
      'requisition.list',
      'GET requisitions',
      'recruitment.application.review',
      false,
      'list requisition versions',
    ],
    [
      'application.inbox',
      'GET requisitions/:id/applications',
      'recruitment.application.review',
      false,
      'list the applications of one requisition',
    ],
    [
      'check.list',
      'GET applications/:id/checks',
      'recruitment.check.manage',
      false,
      'list the checks of one application',
    ],
    [
      'appeal.list',
      'GET decisions/:id/appeals',
      'recruitment.application.review',
      false,
      'list the appeals of one decision',
    ],
    [
      'offer.list',
      'GET offers',
      'recruitment.offer.issue',
      true,
      'list offer versions',
    ],
    [
      'staff_option.list',
      'GET schools/:organizationId/staff-options',
      'recruitment.requisition.publish',
      true,
      'list the staff of one school to choose reviewers from',
    ],
    [
      'decision.list',
      'GET applications/:id/decisions',
      'recruitment.application.review',
      false,
      'list the decisions of one application',
    ],
  ];
  // The two picker reads carry their own pending ids (feature 32 FR-020, 022).
  const ownRequirement: Readonly<Record<string, string>> = {
    'staff_option.list': 'BP-RECRUITMENT-STAFF-OPTION-LIST',
    'decision.list': 'BP-RECRUITMENT-DECISION-LIST',
  };
  return routes.map(([name, route, capability, secondFactor, purpose]) => {
    const [method, path] = route.split(' ');
    const write = method !== 'GET';
    const stem = ownRequirement[name] ?? 'BP-RECRUITMENT-STAFF-OPERATE';
    return {
      catalogue_operation_id: `recruitment.staff.${name}`,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding: `${method} /api/v1/recruitment/${path}`,
      client_versions: [],
      requirement_id: `${stem}-001`,
      acceptance_ids: [`${stem}-AC-001`],
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_RECRUITMENT_RECORD',
      effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
      idempotency: write ? 'INTENT_ID' : 'NONE',
      gates: [
        'supabase-session',
        'school-capability-grant',
        ...(secondFactor ? ['second-factor'] : []),
        write ? 'intent-idempotency' : 'read-only',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      audit_policy: write
        ? 'recruitment-audit-fact'
        : 'denial-audited-no-payload',
      signals: ['operation_gate_denied_total'],
      recovery_path: write
        ? 'intent replay returns the recorded outcome'
        : 'stateless read; no effect to replay',
      purpose,
      resource_scope: 'recruitment records of one school in the session tenant',
      duty_separation: `a stored grant of ${capability} at that school; no role label`,
      projection: 'the declared response fields only',
      effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:recruitment.staff.${name}`,
    };
  });
}

export const RECRUITMENT_STAFF_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  recruitmentStaffEntries();
