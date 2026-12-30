/**
 * Platform operator client for tenant provisioning and archive/restore
 * (feature 14, US-14.4: BP-TENANT-PROVISION-001, BP-TENANT-ARCHIVE-001).
 *
 * Types mirror backend/src/domain-persistence/dto/domain-persistence-provision.dto.ts
 * and domain-persistence-lifecycle.dto.ts. Every mutation carries the same UUID as the
 * `Idempotency-Key` header and the body `intent_id`, so a retry resolves the same
 * request instead of creating a second one. Callers discriminate failures by the
 * envelope `code` (lifecycleErrorCode), never by HTTP status.
 */
import { envelopeCode, hasServerResponse } from '@/lib/domain-persistence/envelope';
import { backendApi } from './backendApi';

export const PROVISIONING_STATES = ['PENDING', 'COMMITTED', 'ABANDONED', 'FAILED'] as const;
export type ProvisioningState = (typeof PROVISIONING_STATES)[number];

export const PROVISIONING_TOPOLOGIES = ['STANDALONE', 'GROUP'] as const;
export type ProvisioningTopology = (typeof PROVISIONING_TOPOLOGIES)[number];

export const TENANT_LIFECYCLE_STATES = [
  'PENDING',
  'ACTIVE',
  'RESTRICTED',
  'SUSPENDED',
  'CANCELED',
  'ARCHIVED',
] as const;
export type TenantLifecycleState = (typeof TENANT_LIFECYCLE_STATES)[number];

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * DomainPersistenceProvisionTenantDto. It has no role, owner principal or subject field by
 * design: the bootstrap owner is named only by the address the pending invitation is sent to,
 * and the owner's identity is bound when that invitation is accepted (OWNER-INVITE-001).
 */
export interface ProvisionTenantRequest {
  owner_contact_email: string;
  country_code: string;
  institution_type: string;
  institution_name: string;
  legal_ack: boolean;
  topology: ProvisioningTopology;
  intent_id: string;
}

export const BOOTSTRAP_OWNER_STATES = ['INVITED_NOT_ACCEPTED', 'ACCEPTED', 'INVITATION_UNUSABLE'] as const;
export type BootstrapOwnerState = (typeof BOOTSTRAP_OWNER_STATES)[number];

/** DomainPersistenceProvisionResultView. */
export interface ProvisionResultView {
  tenant_id: string | null;
  organization_ids: string[];
  state: string;
  recovery_hint: string | null;
  /** Bootstrap owner state from the server; null before the tenant is committed. */
  owner_state: string | null;
  owner_invitation_expires_at: string | null;
}

export function isBootstrapOwnerState(value: string | null | undefined): value is BootstrapOwnerState {
  return (BOOTSTRAP_OWNER_STATES as readonly (string | null | undefined)[]).includes(value);
}

/** DomainPersistenceArchiveTenantDto. `effective_at` is an ISO 8601 instant with an explicit offset. */
export interface ArchiveTenantRequest {
  reason: string;
  effective_at: string;
  intent_id: string;
}

/** DomainPersistenceRestoreTenantDto. */
export interface RestoreTenantRequest {
  reason: string;
  intent_id: string;
}

/** DomainPersistenceTenantLifecycleView. */
export interface TenantLifecycleView {
  tenant_id: string;
  version: number;
  from_state: string | null;
  to_state: string;
  effective_at: string;
  recorded_at: string;
}

export type TenantLifecycleTransition = 'ARCHIVE' | 'RESTORE';

/** Stable envelope codes this client reacts to (backend/src/common/errors/error-codes.ts). */
export const LIFECYCLE_ERROR_CODES = {
  NOT_FOUND: 'PERSISTENCE.RESOURCE.NOT_FOUND',
  INTENT_REUSED: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  EDGE_FORBIDDEN: 'TENANT.LIFECYCLE.EDGE_FORBIDDEN',
  PROFILE_INVALID: 'TENANT.PROVISION.PROFILE_INVALID',
  VERIFIER_UNAVAILABLE: 'TENANT.PROVISION.VERIFIER_UNAVAILABLE',
  SUBJECT_CONFLICT: 'TENANT.PROVISION.SUBJECT_CONFLICT',
  OPERATION_DISABLED: 'RELEASE.OPERATION.DISABLED',
  RELEASE_AUTHORITY_UNAVAILABLE_LEGACY: 'RELEASE_AUTHORITY_UNAVAILABLE',
  RELEASE_AUTHORITY_UNAVAILABLE: 'RELEASE.AUTHORITY.UNAVAILABLE',
  VALIDATION_FAILED: 'VALIDATION.FAILED',
  FORBIDDEN: 'FORBIDDEN',
  /** RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001). */
  OPERATION_NOT_PERMITTED: 'OPERATION.NOT_PERMITTED',
  ROLE_INSUFFICIENT: 'AUTH.ROLE.INSUFFICIENT',
  UNAUTHORIZED: 'UNAUTHORIZED',
  TOKEN_EXPIRED: 'AUTH.TOKEN.EXPIRED',
  SESSION_EXPIRED: 'AUTH.SESSION.EXPIRED',
  RATE_LIMITED: 'TOO_MANY_REQUESTS',
} as const;

export { hasServerResponse };

/** Envelope code from the NestJS exception filter: `{ error: { code } }` (or a bare `{ code }`). */
export function lifecycleErrorCode(error: unknown): string | null {
  return envelopeCode(error);
}

export function isProvisioningState(value: string): value is ProvisioningState {
  return (PROVISIONING_STATES as readonly string[]).includes(value);
}

function idempotencyHeaders(intentId: string): { 'Idempotency-Key': string } {
  return { 'Idempotency-Key': intentId };
}

/**
 * POST /platform/tenants/provision. The body is rebuilt from the DTO fields only, so a
 * role, owner or subject key on the caller's object can never reach the wire; the server
 * issues one pending owner invitation and binds the owner only when it is accepted.
 */
export async function provisionTenant(request: ProvisionTenantRequest): Promise<ProvisionResultView> {
  const body: ProvisionTenantRequest = {
    owner_contact_email: request.owner_contact_email,
    country_code: request.country_code,
    institution_type: request.institution_type,
    institution_name: request.institution_name,
    legal_ack: request.legal_ack,
    topology: request.topology,
    intent_id: request.intent_id,
  };
  const { data } = await backendApi.post<ProvisionResultView>('/platform/tenants/provision', body, {
    headers: idempotencyHeaders(body.intent_id),
  });
  return data;
}

/** GET /platform/tenants/provision/{intentId}: intent state and recovery hint. */
export async function getProvisioningIntent(intentId: string): Promise<ProvisionResultView> {
  const { data } = await backendApi.get<ProvisionResultView>(
    `/platform/tenants/provision/${encodeURIComponent(intentId)}`
  );
  return data;
}

/** POST /platform/tenants/{id}/archive: reversible access and retention transition; deletes nothing. */
export async function archiveTenant(
  tenantId: string,
  request: ArchiveTenantRequest
): Promise<TenantLifecycleView> {
  const body: ArchiveTenantRequest = {
    reason: request.reason,
    effective_at: request.effective_at,
    intent_id: request.intent_id,
  };
  const { data } = await backendApi.post<TenantLifecycleView>(
    `/platform/tenants/${encodeURIComponent(tenantId)}/archive`,
    body,
    { headers: idempotencyHeaders(body.intent_id) }
  );
  return data;
}

/** POST /platform/tenants/{id}/restore: returns an archived tenant with identity, scope and history intact. */
export async function restoreTenant(
  tenantId: string,
  request: RestoreTenantRequest
): Promise<TenantLifecycleView> {
  const body: RestoreTenantRequest = { reason: request.reason, intent_id: request.intent_id };
  const { data } = await backendApi.post<TenantLifecycleView>(
    `/platform/tenants/${encodeURIComponent(tenantId)}/restore`,
    body,
    { headers: idempotencyHeaders(body.intent_id) }
  );
  return data;
}

/**
 * Next transitions the server allows for a tenant. The feature 14 API has no lifecycle
 * read and DomainPersistenceTenantLifecycleView carries no allowed-edge list, so the
 * server publishes none and the portal offers none (deny by default). The portal never
 * derives an edge from a state name: when the backend publishes the list, this is the
 * single place that reads it.
 */
export function publishedLifecycleTransitions(
  _latest: TenantLifecycleView | null
): readonly TenantLifecycleTransition[] {
  return [];
}
