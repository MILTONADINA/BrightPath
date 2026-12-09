import { BadRequestException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { PAGE_LIMIT_MAX } from '../common/page-consistency.helper';
import type { LegacySettlementCaller } from './legacy-settlement-delegation.service';
import type { AuthoritySnapshot } from '../tenancy-lifecycle/authority-generation.helper';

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
 * Most ids one comma-list query value may carry: the platform page maximum
 * (PAGE_LIMIT_MAX), so an id set can never fan a read out wider than a page
 * (INV-MONEY-025).
 */
export const MAX_UUID_LIST_ITEMS = PAGE_LIMIT_MAX;

/**
 * Comma-separated UUID query value (for example `?invoiceIds=a,b`). A value
 * that is not a list of UUIDs, or that carries more than MAX_UUID_LIST_ITEMS
 * entries (counted before any de-duplication), is a 400 before any read.
 */
export const uuidListArg = (value: string | undefined): string[] => {
  const ids = (value ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  if (ids.length > MAX_UUID_LIST_ITEMS) {
    throw new BadRequestException(
      `invoiceIds may list at most ${MAX_UUID_LIST_ITEMS} UUIDs`,
    );
  }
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
  req: RoleScopedRequest & { authoritySnapshot?: AuthoritySnapshot },
): LegacySettlementCaller => ({
  user: {
    sub: requireActorId(req.user?.sub),
    tenant_id: requireTenantId(req.user?.tenant_id),
  },
  ...(req.authoritySnapshot
    ? { authoritySnapshot: req.authoritySnapshot }
    : {}),
});
