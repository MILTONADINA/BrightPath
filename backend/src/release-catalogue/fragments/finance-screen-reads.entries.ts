/**
 * B1231: catalogue rows of the reads the finance collection, payments, reports
 * and adjustments screens make. PENDING REGISTRATION (ledger BM-242): each row
 * cites its own new requirement id, is on no release list and has no boot rule,
 * so a release-restricted runtime refuses every one.
 * release-catalogue.entries.ts carries the same rows, because the build checks
 * evaluate that file alone; finance-screen-reads.entries.spec.ts keeps the two
 * equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

type Shared = Omit<
  CatalogueEntry,
  | 'catalogue_operation_id'
  | 'binding'
  | 'requirement_id'
  | 'acceptance_ids'
  | 'purpose'
  | 'resource_scope'
  | 'projection'
  | 'gates'
  | 'semantic_digest'
>;

const FINANCE_SCREEN_READ: Shared = {
  operation_class: 'BUSINESS_HTTP',
  artifact_member: 'backend',
  client_versions: [],
  scope_kind: 'TENANT_SCHOOL_RESOURCE',
  authentication_class: 'USER',
  dependencies: [],
  data_class: 'TENANT_FINANCIAL_RECORD',
  effect_class: 'NONE',
  idempotency: 'NONE',
  audit_policy: 'denial-audited-no-payload',
  signals: ['operation_gate_denied_total'],
  recovery_path: 'stateless read; no effect to replay',
  duty_separation: 'a read; it names no second actor',
  effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
};

export const FINANCE_SCREEN_READ_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    {
      ...FINANCE_SCREEN_READ,
      catalogue_operation_id: 'finance.fee_draft.read',
      binding: 'GET /api/v1/finance/fee-policy-drafts/:id',
      requirement_id: 'BP-FEE-DRAFT-READ-001',
      acceptance_ids: ['BP-FEE-DRAFT-READ-AC-001'],
      purpose: 'read one fee policy draft or published version',
      resource_scope: 'one fee policy version of a caller finance grant school',
      projection: 'the declared fee policy version fields only',
      gates: [
        'supabase-session',
        'finance-capability',
        'tenant-school-predicate',
        'read-only',
        'manifest-admission',
      ],
      semantic_digest: 'sem.v1:finance.fee_draft.read',
    },
    {
      ...FINANCE_SCREEN_READ,
      catalogue_operation_id: 'finance.obligation_batch.read',
      binding: 'GET /api/v1/finance/obligation-batches/:id',
      requirement_id: 'BP-INVOICE-BATCH-READ-001',
      acceptance_ids: ['BP-INVOICE-BATCH-READ-AC-001'],
      purpose: 'read one obligation batch with its outcome counts',
      resource_scope: 'one batch of a caller finance grant school',
      projection: 'the declared batch fields only',
      gates: [
        'supabase-session',
        'finance-capability',
        'tenant-school-predicate',
        'read-only',
        'manifest-admission',
      ],
      semantic_digest: 'sem.v1:finance.obligation_batch.read',
    },
    {
      ...FINANCE_SCREEN_READ,
      catalogue_operation_id: 'finance.invoice.export_rows',
      binding: 'GET /api/v1/finance/invoices/export',
      requirement_id: 'BP-INVOICE-EXPORT-LIST-001',
      acceptance_ids: ['BP-INVOICE-EXPORT-LIST-AC-001'],
      purpose: 'read the invoice rows of a CSV export',
      resource_scope:
        'the invoices of the schools of the caller role or finance export grant',
      projection: 'the declared invoice export fields only',
      gates: [
        'supabase-session',
        'staff-role-or-school-grant',
        'tenant-school-predicate',
        'read-only',
        'manifest-admission',
      ],
      semantic_digest: 'sem.v1:finance.invoice.export_rows',
    },
  ];
