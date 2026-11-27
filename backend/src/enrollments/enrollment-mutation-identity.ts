import type { Request } from 'express';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * Tenant plus the authenticated actor for an enrolment mutation. The actor is
 * the audit attribution (INV-SEC-010) and is refused when absent
 * (INV-TENANCY-012), never coerced to a literal.
 */
export function mutationIdentity(req: Request) {
  const tenant_id = requireTenantId(req.user?.tenant_id);
  return { tenant_id, actorId: requireActorId(req.user?.sub) };
}
