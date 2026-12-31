/**
 * Catalogue rows of the schools-and-transfer screen of the tenant owner
 * (feature 36 FR-013 to FR-017a). An entry grants, admits and enables nothing.
 * Each row cites its own operation id, PENDING REGISTRATION (ledger BM-074).
 * release-catalogue.entries.ts carries the same function, because the build
 * checks evaluate that file alone; the spec beside this file keeps the two
 * equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

function tenantOwnerLifecycleEntries(): CatalogueEntry[] {
  // PENDING REGISTRATION (ledger BM-074): no register row carries these ids.
  const row = (
    id: string,
    binding: string,
    purpose: string,
    resources: string,
    projection: string,
  ): CatalogueEntry => {
    const read = binding.startsWith('GET ');
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding,
      client_versions: [],
      requirement_id: id,
      acceptance_ids: [id],
      // The only authority is the tenant owner's: tenant-wide, over its schools.
      scope_kind: 'TENANT',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_RECORD',
      effect_class: read ? 'NONE' : 'ZERO_OR_ONE',
      idempotency: read ? 'NONE' : 'INTENT_ID',
      gates: [
        'supabase-session',
        'recorded-tenant-owner',
        'tenant-lifecycle-step-up',
        'tenant-school-predicate',
        read ? 'read-only' : 'intent-idempotency',
        'manifest-admission',
      ],
      audit_policy: read
        ? 'denial-audited-no-payload'
        : 'mutation-and-denial-audited',
      signals: ['operation_gate_denied_total'],
      recovery_path: read
        ? 'stateless read; no effect to replay'
        : 'repeat the same intent and body; the recorded result is returned',
      purpose,
      resource_scope: resources,
      duty_separation:
        'the live recorded tenant owner only; a role label alone grants nothing',
      projection,
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
    };
  };
  return [
    row(
      'organization.school.create',
      'POST /api/v1/organization/schools',
      'create a school and its profile under a group of the session tenant',
      'one group of the session tenant and the one new school under it',
      'the created school pair and its creation fact',
    ),
    row(
      'organization.school.rename',
      'POST /api/v1/organization/schools/:id/name-versions',
      'append a display-name version of one school',
      'one school of the session tenant within the caller school scope',
      'the appended name version',
    ),
    row(
      'organization.school.archive',
      'POST /api/v1/organization/schools/:id/archive',
      'archive one school of a group and keep its history',
      'one school of the session tenant within the caller school scope',
      'the archive fact',
    ),
    row(
      'organization.school.move',
      'POST /api/v1/organization/schools/:id/move',
      'move one school to another group of the same tenant',
      'one school, its source group and destination group, all of the session tenant',
      'the move fact',
    ),
    row(
      'organization.school.topology_read',
      'GET /api/v1/organization/school-topology',
      'list the groups and schools the move and transfer screen chooses from',
      'organizations of the session tenant within the caller school scope, pages of at most 100',
      'id, name, type, parent and archive instant',
    ),
    row(
      'organization.staff.transfer',
      'POST /api/v1/organization/staff-transfers',
      'move one staff assignment between sibling schools',
      'one staff member and two sibling schools of the session tenant',
      'the transfer transition',
    ),
    row(
      'organization.staff.transfer_candidates_read',
      'GET /api/v1/organization/staff-transfers/candidates',
      'list the staff of the source school to choose who is transferred',
      'one school of the session tenant within the caller school scope, at most 100 rows',
      'the minimized staff directory fields',
    ),
  ];
}

export const TENANT_OWNER_LIFECYCLE_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  tenantOwnerLifecycleEntries();
