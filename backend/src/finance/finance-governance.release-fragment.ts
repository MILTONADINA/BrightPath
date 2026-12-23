/**
 * Feature 19 FR-031/FR-032/FR-035: the piece's release-catalogue fragment.
 *
 * DISABLED. Listing an operation here admits nothing: no release profile or
 * manifest names these ids, so the global ReleaseOperationGuard answers every
 * one of them with 404 RELEASE.OPERATION.DISABLED in a release-restricted
 * runtime. FR-031 to FR-035 add no register row and admit no operation, so each
 * entry cites the catalogue-closure row, never a finance requirement it would
 * then appear to deliver.
 *
 * release-catalogue.entries.ts holds a literal copy (it may import no runtime
 * code); release-catalogue-finance-governance.spec.ts holds the two equal.
 */
import type {
  CatalogueEntry,
  RevalidationKind,
} from '../common/release-operation-catalogue.helper';

const READ_GATES: readonly string[] = [
  'supabase-session',
  'finance-role',
  'school-scope',
  'release-applicability',
  'manifest-admission',
];
const WRITE_GATES: readonly string[] = [...READ_GATES, 'intent-idempotency'];

interface GovernedOperation {
  id: string;
  binding: string;
  write: boolean;
  gates: readonly string[];
  purpose: string;
  resourceScope: string;
  dutySeparation: string;
  projection: string;
  recovery: string;
  signal: string;
  dependencies?: readonly string[];
}

function governed(spec: GovernedOperation): CatalogueEntry {
  const revalidation: readonly RevalidationKind[] = ['RELATIONSHIP', 'PROFILE'];
  return {
    catalogue_operation_id: spec.id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: spec.binding,
    client_versions: [],
    requirement_id: 'BP-RELEASE-OPERATIONS-001',
    acceptance_ids: ['BP-RELEASE-AC-005'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: spec.dependencies ?? [],
    data_class: 'TENANT_FINANCIAL_RECORD',
    effect_class: spec.write ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: spec.write ? 'INTENT_ID' : 'NONE',
    gates: spec.gates,
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total', spec.signal],
    recovery_path: spec.recovery,
    purpose: spec.purpose,
    resource_scope: spec.resourceScope,
    duty_separation: spec.dutySeparation,
    projection: spec.projection,
    effect_time_revalidation: revalidation,
    semantic_digest: `sem.v1:${spec.id}`,
  };
}

export const FINANCE_GOVERNANCE_CATALOGUE_FRAGMENT: readonly CatalogueEntry[] =
  [
    governed({
      id: 'finance.governance_draft.list',
      binding: 'GET /api/v1/finance/governance/drafts',
      write: false,
      gates: [...READ_GATES, 'school-grant'],
      purpose:
        'read one bounded page of school fund and provider rule drafts the caller may see',
      resourceScope:
        'drafts of the families the caller holds a school grant for, inside the caller tenant and schools',
      dutySeparation: 'read-only; it drafts and publishes nothing',
      projection: 'the drafts of one page and its continuation metadata',
      recovery: 'repeat the read; no state changes',
      signal: 'finance_governance_draft_read_total',
    }),
    governed({
      id: 'finance.governance_draft.create',
      binding: 'POST /api/v1/finance/governance/drafts',
      write: true,
      gates: [...WRITE_GATES, 'school-grant'],
      purpose: 'draft one school fund or provider rule version',
      resourceScope:
        'the named school inside the caller tenant, re-checked against the caller scope',
      dutySeparation: 'the drafter can never publish the same draft',
      projection: 'the stored draft',
      recovery:
        'intent replay returns the same draft; the same intent with other content is refused',
      signal: 'finance_governance_draft_created_total',
    }),
    governed({
      id: 'finance.governance_version.publish',
      binding: 'POST /api/v1/finance/governance/publications',
      write: true,
      gates: [...WRITE_GATES, 'school-grant'],
      purpose: 'publish or retire one drafted fund or provider rule version',
      resourceScope:
        'one draft of the named school inside the caller tenant, under a current policy',
      dutySeparation:
        'a school-granted person other than the drafter publishes; the drafter is refused',
      projection: 'the append-only published version',
      recovery:
        'intent replay returns the same version; a stale predecessor is refused',
      signal: 'finance_governance_version_published_total',
      dependencies: ['finance.governance_draft.create'],
    }),
    governed({
      id: 'finance.procurement_draft.list',
      binding: 'GET /api/v1/finance/procurement/governed/drafts',
      write: false,
      gates: READ_GATES,
      purpose:
        'read one bounded page of supplier and purchase order drafts awaiting publication',
      resourceScope: 'pending drafts inside the caller tenant and schools',
      dutySeparation: 'read-only; it drafts and publishes nothing',
      projection: 'the drafts of one page and its continuation metadata',
      recovery: 'repeat the read; no state changes',
      signal: 'finance_procurement_draft_read_total',
    }),
    governed({
      id: 'finance.procurement_draft.create',
      binding: 'POST /api/v1/finance/procurement/governed/drafts',
      write: true,
      gates: WRITE_GATES,
      purpose: 'draft one supplier or purchase order version',
      resourceScope:
        'the named school inside the caller tenant, re-checked against the caller scope',
      dutySeparation: 'the drafter can never publish the same draft',
      projection: 'the stored draft and its database-computed total',
      recovery:
        'intent replay returns the same draft; the same intent with other content is refused',
      signal: 'finance_procurement_draft_created_total',
    }),
    governed({
      id: 'finance.procurement_draft.publish',
      binding:
        'POST /api/v1/finance/procurement/governed/drafts/:draftId/publish',
      write: true,
      gates: [...WRITE_GATES, 'named-approver'],
      purpose:
        'publish one supplier or purchase order draft as a named approver',
      resourceScope:
        'one draft (path id) of a school inside the caller tenant and schools',
      dutySeparation:
        'a named approver other than the drafter publishes; the drafter is refused',
      projection: 'the append-only published version',
      recovery:
        'intent replay returns the same version; a stale predecessor is refused',
      signal: 'finance_procurement_published_total',
      dependencies: ['finance.procurement_draft.create'],
    }),
  ];
