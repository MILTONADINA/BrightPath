/**
 * Feature 30 FR-100 to FR-102 (PROVISIONAL): the own-record reads. Both
 * requirement ids are pending registration; every entry is on no release list.
 */
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';

const LEARNER = 'BP-LEARNER-OWN-FEES-READ-001';
const GUARDIAN = 'BP-GUARDIAN-CHILD-FEES-READ-001';

const READS: ReadonlyArray<
  readonly [id: string, path: string, requirement: string, purpose: string]
> = [
  ['learner.own_fees.invoice_list', 'fees/invoices', LEARNER, 'own invoices'],
  ['learner.own_fees.payment_list', 'fees/payments', LEARNER, 'own payments'],
  ['guardian.child.list', 'children', GUARDIAN, 'the guarded learners'],
  [
    'guardian.child_fees.invoice_list',
    'children/:studentId/invoices',
    GUARDIAN,
    "a guarded learner's invoices",
  ],
  [
    'guardian.child_fees.payment_list',
    'children/:studentId/payments',
    GUARDIAN,
    "a guarded learner's payments",
  ],
];

export const OWN_RECORD_ENTRIES: readonly CatalogueEntry[] = READS.map(
  ([id, path, requirement, purpose]) => ({
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: `GET /api/v1/own-records/${path}`,
    client_versions: [],
    requirement_id: requirement,
    acceptance_ids: [requirement],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_LEARNER_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'live-relationship',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: `read ${purpose}`,
    resource_scope:
      'the learner of the verified principal by live relationship in the session tenant',
    duty_separation: 'the related person alone reads; no second actor',
    projection: 'at most 100 rows; nothing is written',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  }),
);
