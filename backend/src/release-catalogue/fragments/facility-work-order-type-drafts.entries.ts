/**
 * Release-catalogue entries of the work-order type drafts (feature 33 FR-017).
 * Listing is not enabling: each row is deny_only and on no release list.
 * release-catalogue.entries.ts carries a literal copy of the block below; the
 * spec beside this file holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

// ---------------------------------------------------------------- copied block
// PENDING REGISTRATION (ledger BM-242, PROVISIONAL): the drafts' own id.
/** J132 drafts. Listing is not admission: nothing below is enabled. */
export const FACILITY_TYPE_DRAFT_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    {
      catalogue_operation_id: 'facility.workorder_type.draft.create',
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding: 'POST /api/v1/security-ops/work-order-types/drafts',
      client_versions: [],
      requirement_id: 'BP-FACILITY-WORKTYPE-DRAFT-001',
      acceptance_ids: ['BP-FACILITY-WORKTYPE-DRAFT-AC-001'],
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_SECURITY_RECORD',
      effect_class: 'ZERO_OR_ONE',
      idempotency: 'INTENT_ID',
      gates: [
        'supabase-session',
        'school-capability',
        'tenant-school-predicate',
        'intent-idempotency',
        'manifest-admission',
      ],
      audit_policy: 'mutation-and-denial-audited',
      signals: ['operation_gate_denied_total'],
      recovery_path: 'repeat for the same intent_id',
      purpose: 'draft one revision of a work-order type',
      resource_scope: 'one leaf school inside the session tenant',
      duty_separation:
        'a manage holder drafts; another appointed person publishes',
      projection: 'the stored draft',
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      deny_only: true,
      semantic_digest: 'sem.v1:facility.workorder_type.draft.create',
    },
    {
      catalogue_operation_id: 'facility.workorder_type.draft.read',
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding: 'GET /api/v1/security-ops/work-order-types/drafts',
      client_versions: [],
      requirement_id: 'BP-FACILITY-WORKTYPE-DRAFT-001',
      acceptance_ids: ['BP-FACILITY-WORKTYPE-DRAFT-AC-001'],
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_SECURITY_RECORD',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: [
        'supabase-session',
        'school-capability',
        'tenant-school-predicate',
        'read-only',
        'manifest-admission',
      ],
      audit_policy: 'denial-audited-no-payload',
      signals: ['operation_gate_denied_total'],
      recovery_path: 'repeat the read',
      purpose: 'list the work-order type drafts of the school',
      resource_scope: 'one leaf school inside the session tenant',
      duty_separation: 'read-only; no record is changed by this read',
      projection: 'a keyset page of at most 100 drafts',
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      deny_only: true,
      semantic_digest: 'sem.v1:facility.workorder_type.draft.read',
    },
    {
      catalogue_operation_id: 'facility.workorder_type.draft.publish',
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding:
        'POST /api/v1/security-ops/work-order-types/drafts/:draftId/publish',
      client_versions: [],
      requirement_id: 'BP-FACILITY-WORKTYPE-DRAFT-001',
      acceptance_ids: ['BP-FACILITY-WORKTYPE-DRAFT-AC-001'],
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_SECURITY_RECORD',
      effect_class: 'ZERO_OR_ONE',
      idempotency: 'INTENT_ID',
      gates: [
        'supabase-session',
        'school-capability',
        'tenant-school-predicate',
        'intent-idempotency',
        'manifest-admission',
      ],
      audit_policy: 'mutation-and-denial-audited',
      signals: ['operation_gate_denied_total'],
      recovery_path: 'repeat for the same intent_id',
      purpose: 'publish the reviewed draft as the current appointee',
      resource_scope: 'one leaf school inside the session tenant',
      duty_separation:
        'nobody who wrote a revision publishes it; fresh step-up',
      projection: 'the published type version',
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      deny_only: true,
      semantic_digest: 'sem.v1:facility.workorder_type.draft.publish',
    },
  ];
// ------------------------------------------------------------ end copied block
