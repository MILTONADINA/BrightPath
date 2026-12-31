/**
 * Catalogue rows of the three lists of the named grant screen (feature-30
 * FR-095 to FR-097), all DISABLED: listing is not enabling. No row has a boot
 * rule and no release profile names these operations.
 * release-catalogue.entries.ts carries the same rows, because the build checks
 * evaluate that file alone; school-capability-reads.entries.spec.ts keeps the
 * two equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

type Shared = Omit<
  CatalogueEntry,
  | 'catalogue_operation_id'
  | 'binding'
  | 'purpose'
  | 'resource_scope'
  | 'projection'
  | 'semantic_digest'
>;

const SHARED: Shared = {
  operation_class: 'BUSINESS_HTTP',
  artifact_member: 'backend',
  client_versions: [],
  requirement_id: 'BP-BLUEPRINT-0420-001',
  acceptance_ids: ['BP-BLUEPRINT-0420-AC-001'],
  scope_kind: 'TENANT_SCHOOL_RESOURCE',
  authentication_class: 'USER',
  dependencies: [],
  data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
  effect_class: 'NONE',
  idempotency: 'NONE',
  gates: [
    'supabase-session',
    'school-administrator-authority',
    'read-only',
    'tenant-school-predicate',
    'manifest-admission',
  ],
  audit_policy: 'denial-audited-no-payload',
  signals: ['operation_gate_denied_total'],
  recovery_path: 'stateless read; no effect to replay',
  duty_separation:
    'only a current staff school administrator of that school, not impersonated',
  effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
};

export const SCHOOL_CAPABILITY_READ_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    {
      ...SHARED,
      catalogue_operation_id: 'access.school_capability.catalogue.read',
      binding:
        'GET /api/v1/access/schools/:organizationId/capabilities/catalogue',
      purpose: 'list the capabilities a school may grant, in words',
      resource_scope: 'the closed catalogue, read for one leaf school',
      projection: 'the declared catalogue page fields only',
      semantic_digest: 'sem.v1:access.school_capability.catalogue.read',
    },
    {
      ...SHARED,
      catalogue_operation_id: 'access.school_capability.grant.read',
      binding: 'GET /api/v1/access/schools/:organizationId/capabilities/grants',
      purpose: 'list the named capability grants of one school',
      resource_scope:
        'the named grants of one leaf school of the session tenant',
      projection: 'the declared grant page fields only',
      semantic_digest: 'sem.v1:access.school_capability.grant.read',
    },
    {
      ...SHARED,
      catalogue_operation_id: 'access.school_capability.grantee.read',
      binding: 'GET /api/v1/access/schools/:organizationId/capabilities/people',
      purpose: 'list the staff of one school a capability may be granted to',
      resource_scope: 'live staff of one leaf school of the session tenant',
      projection: 'person id and display name only',
      semantic_digest: 'sem.v1:access.school_capability.grantee.read',
    },
  ];
