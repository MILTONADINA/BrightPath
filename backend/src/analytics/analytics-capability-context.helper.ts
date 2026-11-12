import { ForbiddenException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import type { LmsAnalyticsRecognitionCapability } from '../common/capabilities/lms-analytics-recognition.capabilities';
import type {
  AnalyticsCapabilityGrantSource,
  CapabilityScopedRequest,
} from './analytics-capability.guard';

export interface CapabilityAccessContext {
  tenantId: string;
  userId: string;
  /** Every capability the guard found granted, each with its own schools. */
  grants: Partial<
    Record<LmsAnalyticsRecognitionCapability, ActorOrganizationScope>
  >;
  /**
   * The schools of the sole granted capability. When a route admits several
   * capabilities and more than one is granted this is empty (fail closed):
   * use scopeOf() so one capability's grant never widens another's.
   */
  organizationScope: ActorOrganizationScope;
}

/** Schools in which `capability` is granted; empty when it is not. */
export function scopeOf(
  context: CapabilityAccessContext,
  capability: LmsAnalyticsRecognitionCapability,
): ActorOrganizationScope {
  return (
    context.grants[capability] ?? { tenantWide: false, organizationIds: [] }
  );
}

/**
 * Fail-closed service context built from AnalyticsCapabilityGuard output; a
 * request the guard did not admit carries no grants and is refused.
 */
export function capabilityAccessContext(
  req: CapabilityScopedRequest | undefined,
): CapabilityAccessContext {
  const tenantId = requireTenantId(req?.user?.tenant_id);
  const userId = requireActorId(req?.user?.sub);
  const grants = req?.capabilityGrants ?? {};
  const scopes = Object.values(grants);
  if (scopes.length === 0) {
    throw new ForbiddenException({ code: 'CAPABILITY.NOT_GRANTED' });
  }
  const organizationScope =
    scopes.length === 1
      ? scopes[0]
      : { tenantWide: false, organizationIds: [] as string[] };
  return { tenantId, userId, grants, organizationScope };
}

/**
 * True when `userId` holds `capability` for the school leaf (a tenant-wide
 * grant covers every school; otherwise the leaf must be named). Role labels
 * never answer this: only the grant source does (OWNER-GRANT-001).
 */
export async function holdsCapabilityForLeaf(
  grants: AnalyticsCapabilityGrantSource,
  scope: { tenantId: string; organizationId: string },
  userId: string,
  capability: LmsAnalyticsRecognitionCapability,
): Promise<boolean> {
  const granted = await grants.grantedScope(scope.tenantId, userId, capability);
  return (
    granted !== null &&
    (granted.tenantWide ||
      granted.organizationIds.includes(scope.organizationId))
  );
}
