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
  // No release may run these yet: refused even if listed by mistake.
  deny_only: true,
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
      scope_kind: 'TENANT_SCHOOL',
      catalogue_operation_id: 'finance.fee_draft.list',
      binding: 'GET /api/v1/finance/fee-policy-drafts',
      requirement_id: 'BP-FEE-DRAFT-LIST-001',
      acceptance_ids: ['BP-FEE-DRAFT-LIST-AC-001'],
      purpose: 'list fee policy drafts and published versions',
      resource_scope: 'fee policy versions of the caller finance grant schools',
      projection: 'a keyset page of at most 100 declared fee policy versions',
      gates: [
        'supabase-session',
        'finance-capability',
        'tenant-school-predicate',
        'read-only',
        'manifest-admission',
      ],
      semantic_digest: 'sem.v1:finance.fee_draft.list',
    },
    {
      ...FINANCE_SCREEN_READ,
      scope_kind: 'TENANT_SCHOOL',
      catalogue_operation_id: 'finance.fee_item.list',
      binding: 'GET /api/v1/finance/fee-items',
      requirement_id: 'BP-FEE-ITEM-LIST-001',
      acceptance_ids: ['BP-FEE-ITEM-LIST-AC-001'],
      purpose: 'list fee items',
      resource_scope: 'fee items of the caller finance grant schools',
      projection: 'a keyset page of at most 100 declared fee items',
      gates: [
        'supabase-session',
        'finance-capability',
        'tenant-school-predicate',
        'read-only',
        'manifest-admission',
      ],
      semantic_digest: 'sem.v1:finance.fee_item.list',
    },
    {
      ...FINANCE_SCREEN_READ,
      catalogue_operation_id: 'finance.obligation_batch_item.list',
      binding: 'GET /api/v1/finance/obligation-batches/:id/items',
      requirement_id: 'BP-INVOICE-BATCH-ITEM-LIST-001',
      acceptance_ids: ['BP-INVOICE-BATCH-ITEM-LIST-AC-001'],
      purpose: 'list the items of one obligation batch',
      resource_scope: 'one batch of a caller finance grant school',
      projection: 'a keyset page of at most 100 batch items',
      gates: [
        'supabase-session',
        'finance-capability',
        'tenant-school-predicate',
        'read-only',
        'manifest-admission',
      ],
      semantic_digest: 'sem.v1:finance.obligation_batch_item.list',
    },
    {
      ...FINANCE_SCREEN_READ,
      catalogue_operation_id: 'finance.settlement_allocation.list',
      binding: 'GET /api/v1/finance/settlements/:id/allocations',
      requirement_id: 'BP-PAYMENT-ALLOCATION-LIST-001',
      acceptance_ids: ['BP-PAYMENT-ALLOCATION-LIST-AC-001'],
      purpose: 'list the allocations of one settlement',
      resource_scope: 'one settlement of a caller finance grant school',
      projection:
        'a keyset page of at most 100 allocations and the settlement summary',
      gates: [
        'supabase-session',
        'finance-capability',
        'tenant-school-predicate',
        'read-only',
        'manifest-admission',
      ],
      semantic_digest: 'sem.v1:finance.settlement_allocation.list',
    },
    {
      ...FINANCE_SCREEN_READ,
      catalogue_operation_id: 'finance.outstanding_invoice.list',
      binding: 'GET /api/v1/finance/students/:studentId/invoices/unpaid',
      requirement_id: 'BP-PAYMENT-OUTSTANDING-LIST-001',
      acceptance_ids: ['BP-PAYMENT-OUTSTANDING-LIST-AC-001'],
      purpose: 'list the outstanding invoices of one learner',
      resource_scope:
        'one learner of a school where the caller holds BP-PAYMENT-ALLOCATE-001',
      projection: 'a keyset page of at most 100 outstanding invoices',
      gates: [
        'supabase-session',
        'school-capability',
        'tenant-school-predicate',
        'read-only',
        'manifest-admission',
      ],
      semantic_digest: 'sem.v1:finance.outstanding_invoice.list',
    },
    {
      ...FINANCE_SCREEN_READ,
      scope_kind: 'TENANT_SCHOOL',
      catalogue_operation_id: 'finance.statement_student.list',
      binding: 'GET /api/v1/finance/students/list-for-statements',
      requirement_id: 'BP-STATEMENT-STUDENT-LIST-001',
      acceptance_ids: ['BP-STATEMENT-STUDENT-LIST-AC-001'],
      purpose: 'pick the learner of a statement',
      resource_scope:
        'learners of the schools where the caller holds BP-STATEMENT-VIEW-001',
      projection:
        'a keyset page of at most 100 learner names, admission numbers, email addresses and school ids',
      gates: [
        'supabase-session',
        'school-capability',
        'tenant-school-predicate',
        'read-only',
        'manifest-admission',
      ],
      semantic_digest: 'sem.v1:finance.statement_student.list',
    },
  ];
