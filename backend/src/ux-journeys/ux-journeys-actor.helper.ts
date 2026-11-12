import { UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireTenantId } from '../common/require-tenant-id';
import type { SupportHandoffActor } from './support-handoffs-audit.helper';

/** Tenant and user come from the authenticated principal only, never the body. */
export function uxJourneysActorOf(req: AuthenticatedRequest): SupportHandoffActor {
  const userId = req.user?.sub ?? req.user?.userId;
  if (!userId) throw new UnauthorizedException('User not authenticated');
  return { tenantId: requireTenantId(req.user?.tenant_id), userId };
}
