/**
 * PS-AC6: catalogue rows of the platform-admin screens' routes. PENDING
 * REGISTRATION (ledger BM-242): each cites its own id, on no release list, so a
 * restricted runtime refuses it. supervisor ruling 2026-12-23, owner confirms
 * before main. release-catalogue.entries.ts carries the same rows, because the
 * build checks evaluate that file alone;
 * platform-operator-screens.entries.spec.ts keeps the two equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

const PLATFORM_SCREEN_SHARED = {
  operation_class: 'BUSINESS_HTTP',
  artifact_member: 'backend',
  client_versions: [],
  scope_kind: 'PUBLICATION',
  authentication_class: 'CONTROL_PLANE',
  dependencies: [],
  signals: ['operation_gate_denied_total'],
  effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
} satisfies Partial<CatalogueEntry>;

export const PLATFORM_OPERATOR_SCREEN_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    {
      ...PLATFORM_SCREEN_SHARED,
      catalogue_operation_id: 'platform.operator.tenant.read',
      binding: 'GET /api/v1/platform/tenants/:id',
      requirement_id: 'BP-PLATFORM-TENANT-VIEW-001',
      acceptance_ids: ['BP-PLATFORM-TENANT-VIEW-AC-001'],
      data_class: 'PLATFORM_TENANT_LIFECYCLE_METADATA',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: ['bff-session-csrf', 'live-platform-grant', 'manifest-admission'],
      audit_policy: 'redacted-authorization-denial',
      recovery_path: 'repeat the read; no state changes',
      purpose: 'read one tenant for an operator page',
      resource_scope:
        'platform control plane; the route path names any target tenant',
      duty_separation: 'read-only; live platform operator grant',
      projection: 'the fields of the route response only',
      semantic_digest: 'sem.v1:platform.operator.tenant.read',
    },
    {
      ...PLATFORM_SCREEN_SHARED,
      catalogue_operation_id: 'platform.operator.subscription.summary',
      binding: 'GET /api/v1/platform/subscriptions/summary',
      requirement_id: 'BP-PLATFORM-SUBSCRIPTION-SUMMARY-001',
      acceptance_ids: ['BP-PLATFORM-SUBSCRIPTION-SUMMARY-AC-001'],
      data_class: 'PLATFORM_AGGREGATE_METRICS',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: [
        'bff-session-csrf',
        'platform-grant-or-vendor-role',
        'manifest-admission',
      ],
      audit_policy: 'redacted-authorization-denial',
      recovery_path: 'repeat the read; no state changes',
      purpose: 'read the plan mix and the renewals due',
      resource_scope:
        'platform control plane; the route path names any target tenant',
      duty_separation:
        'read-only; live platform operator grant, or the vendor role label',
      projection: 'the fields of the route response only',
      semantic_digest: 'sem.v1:platform.operator.subscription.summary',
    },
    {
      ...PLATFORM_SCREEN_SHARED,
      catalogue_operation_id: 'platform.operator.dashboard.tenants',
      binding: 'GET /api/v1/platform/dashboard/tenants',
      requirement_id: 'BP-PLATFORM-DASHBOARD-TENANT-001',
      acceptance_ids: ['BP-PLATFORM-DASHBOARD-TENANT-AC-001'],
      data_class: 'PLATFORM_TENANT_LIFECYCLE_METADATA',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: ['bff-session-csrf', 'live-platform-grant', 'manifest-admission'],
      audit_policy: 'redacted-authorization-denial',
      recovery_path: 'repeat the read; no state changes',
      purpose: 'list tenants on the operator dashboard',
      resource_scope:
        'platform control plane; the route path names any target tenant',
      duty_separation: 'read-only; live platform operator grant',
      projection: 'the fields of the route response only',
      semantic_digest: 'sem.v1:platform.operator.dashboard.tenants',
    },
    {
      ...PLATFORM_SCREEN_SHARED,
      catalogue_operation_id: 'platform.operator.dashboard.payment_issues',
      binding: 'GET /api/v1/platform/dashboard/payment-issues',
      requirement_id: 'BP-PLATFORM-PAYMENT-ISSUE-001',
      acceptance_ids: ['BP-PLATFORM-PAYMENT-ISSUE-AC-001'],
      data_class: 'PLATFORM_TENANT_BILLING_STATUS',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: ['bff-session-csrf', 'live-platform-grant', 'manifest-admission'],
      audit_policy: 'redacted-authorization-denial',
      recovery_path: 'repeat the read; no state changes',
      purpose: 'list tenants with a payment or subscription issue',
      resource_scope:
        'platform control plane; the route path names any target tenant',
      duty_separation: 'read-only; live platform operator grant',
      projection: 'the fields of the route response only',
      semantic_digest: 'sem.v1:platform.operator.dashboard.payment_issues',
    },
    {
      ...PLATFORM_SCREEN_SHARED,
      catalogue_operation_id: 'platform.operator.quota_breach.read',
      binding: 'GET /api/v1/platform/quota-breaches',
      requirement_id: 'BP-PLATFORM-QUOTA-BREACH-001',
      acceptance_ids: ['BP-PLATFORM-QUOTA-BREACH-AC-001'],
      data_class: 'PLATFORM_AGGREGATE_METRICS',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: ['bff-session-csrf', 'live-platform-grant', 'manifest-admission'],
      audit_policy: 'redacted-authorization-denial',
      recovery_path: 'repeat the read; no state changes',
      purpose: 'read the tenants over a quota',
      resource_scope:
        'platform control plane; the route path names any target tenant',
      duty_separation: 'read-only; live platform operator grant',
      projection: 'the fields of the route response only',
      semantic_digest: 'sem.v1:platform.operator.quota_breach.read',
    },
    {
      ...PLATFORM_SCREEN_SHARED,
      catalogue_operation_id: 'platform.operator.system_health.read',
      binding: 'GET /api/v1/platform/system/health',
      requirement_id: 'BP-PLATFORM-SYSTEM-HEALTH-001',
      acceptance_ids: ['BP-PLATFORM-SYSTEM-HEALTH-AC-001'],
      data_class: 'PLATFORM_OPERATIONAL_STATUS',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: ['bff-session-csrf', 'live-platform-grant', 'manifest-admission'],
      audit_policy: 'redacted-authorization-denial',
      recovery_path: 'repeat the read; no state changes',
      purpose: 'read the system health status',
      resource_scope:
        'platform control plane; the route path names any target tenant',
      duty_separation: 'read-only; live platform operator grant',
      projection: 'the fields of the route response only',
      semantic_digest: 'sem.v1:platform.operator.system_health.read',
    },
    {
      ...PLATFORM_SCREEN_SHARED,
      catalogue_operation_id: 'platform.operator.provisioning_status.read',
      binding: 'GET /api/v1/platform/tenants/provision/:intentId',
      requirement_id: 'BP-PLATFORM-PROVISION-STATUS-001',
      acceptance_ids: ['BP-PLATFORM-PROVISION-STATUS-AC-001'],
      data_class: 'PLATFORM_TENANT_LIFECYCLE_METADATA',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: ['bff-session-csrf', 'live-platform-grant', 'manifest-admission'],
      audit_policy: 'redacted-authorization-denial',
      recovery_path: 'repeat the read; no state changes',
      purpose: 'read the state of one provisioning intent',
      resource_scope:
        'platform control plane; the route path names any target tenant',
      duty_separation: 'read-only; live platform operator grant',
      projection: 'the fields of the route response only',
      semantic_digest: 'sem.v1:platform.operator.provisioning_status.read',
    },
  ];
