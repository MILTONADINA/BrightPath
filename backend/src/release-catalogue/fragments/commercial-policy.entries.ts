/**
 * J136 (PROVISIONAL): catalogue rows of the cancellation policy routes, all
 * DISABLED: listing is not enabling. They cite the pending requirement
 * BP-TENANT-CANCEL-POLICY-001, which is on no release list, and have no boot
 * rule, so a release-restricted runtime refuses each one.
 * release-catalogue.entries.ts carries the same rows, because the build checks
 * evaluate that file alone and cannot follow an import;
 * commercial-policy.entries.spec.ts keeps the two equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

export const COMMERCIAL_POLICY_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id:
      'platform.commercial_policy.cancellation.tenants_read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/platform/commercial-policies/cancellation/tenants',
    client_versions: [],
    requirement_id: 'BP-TENANT-CANCEL-POLICY-001',
    acceptance_ids: ['BP-TENANT-CANCEL-POLICY-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'PLATFORM_TENANT_LIFECYCLE_METADATA',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'live-platform-grant',
      'aal2',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'choose the tenant a cancellation policy names',
    resource_scope:
      'tenant ids and names, at most 100 a page; no school content',
    duty_separation: 'operator read; either catalogue operation',
    projection: 'tenant id and name only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest:
      'sem.v1:platform.commercial_policy.cancellation.tenants_read',
  },
  {
    catalogue_operation_id:
      'platform.commercial_policy.cancellation.drafts_read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding:
      'GET /api/v1/platform/commercial-policies/cancellation/tenants/:tenantId/drafts',
    client_versions: [],
    requirement_id: 'BP-TENANT-CANCEL-POLICY-001',
    acceptance_ids: ['BP-TENANT-CANCEL-POLICY-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'PLATFORM_COMMERCIAL_CATALOGUE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'live-platform-grant',
      'aal2',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'read one tenant cancellation policy drafts',
    resource_scope: 'server-resolved tenant (path id); at most 100 a page',
    duty_separation: 'operator read; either catalogue operation',
    projection: 'the declared draft terms and publication time',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest:
      'sem.v1:platform.commercial_policy.cancellation.drafts_read',
  },
  {
    catalogue_operation_id: 'platform.commercial_policy.cancellation.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding:
      'POST /api/v1/platform/commercial-policies/cancellation/tenants/:tenantId/drafts',
    client_versions: [],
    requirement_id: 'BP-TENANT-CANCEL-POLICY-001',
    acceptance_ids: ['BP-TENANT-CANCEL-POLICY-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'PLATFORM_COMMERCIAL_CATALOGUE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'live-platform-grant',
      'aal2',
      'mfa-session-proof',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'append-only-policy-draft',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent; a reused key with another request is refused',
    purpose: 'draft one tenant cancellation policy version; not in force',
    resource_scope: 'server-resolved tenant (path id); one draft per intent',
    duty_separation:
      'a live operator grant holding saas.catalog.manage; drafting never publishes',
    projection: 'the declared draft fields only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:platform.commercial_policy.cancellation.draft',
  },
  {
    catalogue_operation_id: 'platform.commercial_policy.cancellation.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding:
      'POST /api/v1/platform/commercial-policies/cancellation/drafts/:draftId/publication',
    client_versions: [],
    requirement_id: 'BP-TENANT-CANCEL-POLICY-001',
    acceptance_ids: ['BP-TENANT-CANCEL-POLICY-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'PLATFORM_COMMERCIAL_CATALOGUE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'live-platform-grant',
      'aal2',
      'mfa-session-proof',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-policy-publication-and-audit',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent; a reused key with another request is refused',
    purpose: 'publish another person draft as the next tenant policy version',
    resource_scope: 'the tenant of the stored draft',
    duty_separation:
      'a live operator grant holding saas.catalog.approve, never the drafter',
    projection: 'the declared publication fields only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:platform.commercial_policy.cancellation.publish',
  },
];
