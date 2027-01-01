/**
 * Release-catalogue entry of the work-order list the site-safety screen picks
 * from (feature 33 AC-J133-3).
 *
 * A catalogue entry is identity and grants nothing. The requirement id is
 * pending registration and on no release list, so no list-A selector includes
 * the handler. release-catalogue.entries.ts carries a literal copy of the block
 * below (its build check refuses a runtime import); the spec beside this file
 * holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

// ---------------------------------------------------------------- copied block
// PENDING REGISTRATION (ledger BM-242, PROVISIONAL): the list's own id.
/** J133 pickers. Listing is not admission: nothing below is enabled. */
export const FACILITY_WORK_ORDER_LIST_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    {
      catalogue_operation_id: 'facility.workorder.read',
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding: 'GET /api/v1/security-ops/work-orders',
      client_versions: [],
      requirement_id: 'BP-FACILITY-WORKORDER-LIST-READ-001',
      acceptance_ids: ['BP-FACILITY-WORKORDER-LIST-READ-AC-001'],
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
      purpose: 'list the work orders of the school',
      resource_scope: 'one leaf school inside the session tenant',
      duty_separation: 'read-only; no record is changed by this read',
      projection: 'a keyset page of at most 100 work orders',
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      semantic_digest: 'sem.v1:facility.workorder.read',
    },
  ];
// ------------------------------------------------------------ end copied block
