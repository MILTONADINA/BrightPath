import type {
  CrossTenantReadAttempt,
  SupportElevation,
} from './support-elevation-policy.helper';

/** Shared fixtures for the Feature 37 support-elevation specs. */
export const NOW = Date.parse('2026-11-10T12:00:00.000Z');

export const ATTEMPT: CrossTenantReadAttempt = {
  actorId: 'operator-1',
  actorTenantId: null,
  targetTenantId: 'tenant-b',
  targetOrganizationId: 'org-b1',
  purpose: 'INCIDENT-4411 restore check',
};

export const COMPLETE_ELEVATION: SupportElevation = {
  operator_id: 'operator-1',
  purpose: 'INCIDENT-4411 restore check',
  target_tenant_id: 'tenant-b',
  target_scope_kind: 'SCHOOL',
  target_organization_id: 'org-b1',
  expires_at: new Date(NOW + 10 * 60 * 1000),
  approved_by: 'owner-1',
};
