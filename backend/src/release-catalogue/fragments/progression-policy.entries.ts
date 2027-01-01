/**
 * Catalogue rows of the four progression policy publication routes (feature 22
 * FR-012, J165), all DISABLED: listing is not enabling. The requirement id is
 * PENDING REGISTRATION (ledger BM-111); the register is the owner's.
 * release-catalogue.entries.ts carries the same function, because the build
 * checks evaluate that file alone; the spec beside this file keeps the two
 * equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

function progressionPolicyEntries(): CatalogueEntry[] {
  // PENDING REGISTRATION (ledger BM-111): no register row names this act yet.
  const shared = {
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-PROGRESSION-POLICY-001',
    acceptance_ids: ['BP-PROGRESSION-POLICY-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    signals: ['operation_gate_denied_total'],
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    resource_scope: 'the policy versions of the session leaf school',
  } as const;
  const write = (id: string, path: string, purpose: string, duty: string) => ({
    ...shared,
    catalogue_operation_id: id,
    binding: `POST /api/v1/progression/policy-versions${path}`,
    effect_class: 'ZERO_OR_ONE' as const,
    idempotency: 'INTENT_ID' as const,
    gates: [
      'supabase-session',
      'school-named-approver',
      'intent-idempotency',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'append-only-record-and-audit-fact',
    recovery_path: 'intent replay returns the first answer',
    purpose,
    duty_separation: duty,
    projection: 'the declared policy version fields only',
    semantic_digest: `sem.v1:${id}`,
  });
  const read = (id: string, path: string, purpose: string) => ({
    ...shared,
    catalogue_operation_id: id,
    binding: `GET /api/v1/progression/policy-versions${path}`,
    effect_class: 'NONE' as const,
    idempotency: 'NONE' as const,
    gates: [
      'supabase-session',
      'school-named-approver',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    recovery_path: 'stateless read; no effect to replay',
    purpose,
    duty_separation: 'a read; no second actor',
    projection: 'the declared policy version fields only',
    semantic_digest: `sem.v1:${id}`,
  });
  return [
    write(
      'progression.policy.version.draft',
      '',
      'draft one school progression policy version',
      'a draft takes effect only when another named person approves it',
    ),
    write(
      'progression.policy.version.approve',
      '/:id/approve',
      "approve another person's drafted policy version",
      'the approver is named by the school and is not the drafter',
    ),
    read(
      'progression.policy.versions.list',
      '',
      'list the policy versions of the school',
    ),
    read(
      'progression.policy.version.read',
      '/:id',
      'read one policy version of the school',
    ),
    // FR-012 (f), PENDING REGISTRATION like the four above.
    {
      ...write(
        'progression.policy.reference.add',
        '',
        'add one rule, evidence, notice or appeal reference of the school',
        'a reference grants nothing; the policy citing it needs a second person',
      ),
      binding: 'POST /api/v1/progression/policy-references',
      resource_scope: 'the policy references of the session leaf school',
      projection: 'the declared reference fields only',
    },
    {
      ...read(
        'progression.policy.references.list',
        '',
        'list the policy references of the school',
      ),
      binding: 'GET /api/v1/progression/policy-references',
      resource_scope: 'the policy references of the session leaf school',
      projection: 'the declared reference fields only',
    },
  ];
}

export const PROGRESSION_POLICY_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  progressionPolicyEntries();
