/**
 * Release-catalogue entry of the J130 appointment pickers (feature 33 FR-019).
 *
 * A catalogue entry is identity and grants nothing. The requirement id is
 * pending registration and on no release list, so no list-A selector includes
 * the handler. release-catalogue.entries.ts carries a literal copy of the block
 * below (its build check refuses a runtime import); the spec beside this file
 * holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

// ---------------------------------------------------------------- copied block
// PENDING REGISTRATION (ledger BM-242, PROVISIONAL): the pickers' own id.
/** J130 pickers. Listing is not admission: nothing below is enabled. */
export const SECURITY_ROUND_OPTION_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    {
      catalogue_operation_id: 'security.round.assignment_option.read',
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding: 'GET /api/v1/security-ops/round-appointment-options',
      client_versions: [],
      requirement_id: 'BP-SECURITY-ROUND-OPTION-READ-001',
      acceptance_ids: ['BP-SECURITY-ROUND-OPTION-READ-AC-001'],
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_SECURITY_RECORD',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: [
        'supabase-session',
        'school-named-approver',
        'tenant-school-predicate',
        'read-only',
        'manifest-admission',
      ],
      audit_policy: 'denial-audited-no-payload',
      signals: ['operation_gate_denied_total'],
      recovery_path: 'stateless read; no effect to replay',
      purpose: 'list the officers or rounds a named round approver picks from',
      resource_scope: 'one leaf school inside the session tenant',
      duty_separation: 'read-only; no record is changed by this read',
      projection: 'a keyset page of at most 100 ids with a display label',
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      semantic_digest: 'sem.v1:security.round.assignment_option.read',
    },
  ];
// ------------------------------------------------------------ end copied block
