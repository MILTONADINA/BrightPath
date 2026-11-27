import { UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireTenantId } from '../common/require-tenant-id';
import type { SupportHandoffActor } from './support-handoffs-audit.helper';

/** Tenant and user come from the authenticated principal only, never the body. */
export function uxJourneysActorOf(
  req: AuthenticatedRequest,
): SupportHandoffActor {
  const userId = req.user?.sub ?? req.user?.userId;
  if (!userId) throw new UnauthorizedException('User not authenticated');
  return { tenantId: requireTenantId(req.user?.tenant_id), userId };
}

/**
 * The caller of a per-principal read whose answer has a PLATFORM-scope branch:
 * the same server-derived user id, and the principal's tenant when it carries
 * one (null for a platform operator, whose grant is issued with no tenant —
 * feature-30 line 153). A missing tenant is never coerced to ''; the
 * capability projection decides what a tenant-less principal may see.
 */
export function uxJourneysViewerOf(req: AuthenticatedRequest): {
  tenantId: string | null;
  userId: string;
} {
  const userId = req.user?.sub ?? req.user?.userId;
  if (!userId) throw new UnauthorizedException('User not authenticated');
  return { tenantId: req.user?.tenant_id ?? null, userId };
}
