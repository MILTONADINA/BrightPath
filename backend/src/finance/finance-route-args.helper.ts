import { BadRequestException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import type { LegacySettlementCaller } from './legacy-settlement-delegation.service';

/**
 * Shared request-argument helpers for the legacy finance controllers
 * (extracted to keep those controllers under the 150-line cap).
 */

/** Verified JWT actor; fails closed when the principal carries no `sub`. */
export const actorId = (req: RoleScopedRequest): string =>
  requireActorId(req.user?.sub);

/**
 * Verified actor + JWT-derived tenant as one identity object. Both fail closed
 * (401 / 403) before the caller reaches any service, which is the request
 * identity contract every finance handler owes (FR-001).
 */
export const actorTenant = (
  req: RoleScopedRequest,
): { actorId: string; tenantId: string } => ({
  actorId: actorId(req),
  tenantId: requireTenantId(req.tenantId),
});

/** Optional resolved tenant as a spread-able argument list. */
export const tenantArg = (req: RoleScopedRequest): string[] =>
  req.tenantId === undefined ? [] : [req.tenantId];

/**
 * Comma-separated UUID query value (for example `?invoiceIds=a,b`). A value
 * that is not a list of UUIDs is a 400 before any read.
 */
export const uuidListArg = (value: string | undefined): string[] => {
  const ids = (value ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  if (ids.some((id) => !isUUID(id))) {
    throw new BadRequestException('invoiceIds must be a list of UUIDs');
  }
  return ids;
};

/**
 * The verified JWT caller of a legacy record-payment route, as the identity
 * the settlement delegation records. Actor and tenant fail closed (401 / 403)
 * at the controller boundary, so no service ever sees an empty id.
 */
export const settlementCallerArg = (
  req: RoleScopedRequest,
): LegacySettlementCaller => ({
  user: {
    sub: requireActorId(req.user?.sub),
    tenant_id: requireTenantId(req.user?.tenant_id),
  },
});
