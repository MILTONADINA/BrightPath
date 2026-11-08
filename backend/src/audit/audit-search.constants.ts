/**
 * LB-06-F09 (CTO decision 2026-11-07, option A): the platform operator searches
 * control-plane facts only, across tenants, and never reads school content or
 * any payload. This closed allowlist is the whole operator scope. Each entry is
 * an exact audit_logs.resource_type string that an audit writer in backend/src
 * produces for a control-plane operation:
 *
 *   'Tenant'           tenant update: status (restriction/activation), name,
 *                      domain, tier. platform/platform-audit.helper.ts:52,
 *                      reached from platform/platform.service.ts:52
 *                      (updateTenant).
 *   'SubscriptionPlan' plan deletion, subscription/entitlement catalogue.
 *                      finance/finance-platform-audit.helper.ts:26.
 *   'entitlement'      entitlement (feature/quota) denial fact.
 *                      entitlements/entitlements-quota-limit.helper.ts:132.
 *
 * Not in the set, on purpose:
 *   - principal bind, grant issue/revoke, session revocation: no audit_logs
 *     writer exists in backend/src for these operations (bff session revocation
 *     and grant issuance write no audit_logs row). Nothing to allowlist yet.
 *   - impersonation.* rows (auth/impersonation-lifecycle.helper.ts:84): support
 *     access, governed by BP-SUPPORT-EXCEPTIONAL-ACCESS-001 (disabled).
 *   - 'tenant' (lowercase, settings/settings-data-privacy.service.ts:65): a
 *     tenant's own data-deletion request, not a control-plane change.
 */
export const CONTROL_PLANE_AUDIT_RESOURCE_TYPES = [
  'Tenant',
  'SubscriptionPlan',
  'entitlement',
] as const;

export type ControlPlaneAuditResourceType =
  (typeof CONTROL_PLANE_AUDIT_RESOURCE_TYPES)[number];
