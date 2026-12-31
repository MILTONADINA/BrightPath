import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { AssetJourneyCapability } from '../../common/capabilities/asset-stock-journeys.capabilities';
import {
  holdsCapability,
  type CapabilityHoldingClient,
} from '../../auth/role-grants/school-capability-holding.helper';
import {
  requireTenantPerson,
  requireTenantSchool,
} from '../../common/tenant-target.helper';
import { provenSecondFactor } from './asj-second-factor';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Feature 58 shared journey context (FR-015).
 *
 * Prisma connects as service_role and bypasses RLS, so every journey query
 * carries the explicit `tenant_id` + school-leaf `organization_id` returned
 * here. The leaf is named by the caller and the caller must hold a stored grant
 * of the stage capability there; a tenant id is never accepted from the client.
 */
export interface JourneyScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
}

export type JourneyScopeReader = CapabilityHoldingClient;

export const JOURNEY_MAX_PAGE = 100;
export const JOURNEY_DEFAULT_PAGE = 25;

/**
 * The stage capability at the named school, read from the grant store with the
 * request's proven factor. A foreign school, no grant and a capability nobody
 * can be given all answer 404, so existence is not disclosed.
 */
export async function resolveJourneyScope(
  prisma: JourneyScopeReader,
  actorId: string,
  capability: AssetJourneyCapability,
  organizationId: string,
): Promise<JourneyScope> {
  const profile = await prisma.profiles.findUnique({
    where: { id: actorId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) {
    throw new ForbiddenException('The caller has no tenant');
  }
  const held = await holdsCapability(
    profile.tenant_id,
    organizationId,
    capability,
    actorId,
    new Date(),
    prisma,
    provenSecondFactor(),
  );
  if (!held) {
    throw new NotFoundException({ code: ErrorCode.RESOURCE_NOT_FOUND });
  }
  return { tenantId: profile.tenant_id, organizationId, actorId };
}

/**
 * INV-TENANCY-100: a write that looks no row up under the body's school checks
 * that school itself, because a tenant-wide scope covers any id.
 */
export function requireScopeSchool(
  db: Parameters<typeof requireTenantSchool>[0],
  scope: JourneyScope,
): Promise<string> {
  return requireTenantSchool(
    db,
    scope.tenantId,
    scope.organizationId,
    'Not found',
  );
}

/** INV-TENANCY-100: a person named for this leaf's record is a user of it. */
export function requireLeafPerson(
  db: Parameters<typeof requireTenantPerson>[0],
  scope: JourneyScope,
  personId: string,
): Promise<void> {
  return requireTenantPerson(
    db,
    scope.tenantId,
    personId,
    'Not found',
    scope.organizationId,
  );
}

/** The tenant + leaf predicate every journey query spreads into `where`. */
export function scopeWhere(scope: JourneyScope): {
  tenant_id: string;
  organization_id: string;
} {
  return { tenant_id: scope.tenantId, organization_id: scope.organizationId };
}

export function clampJourneyLimit(limit?: number): number {
  if (!limit || !Number.isFinite(limit)) return JOURNEY_DEFAULT_PAGE;
  return Math.min(Math.max(Math.trunc(limit), 1), JOURNEY_MAX_PAGE);
}

/** Stable semantic digest of an intent's request body, order-insensitive. */
export function intentDigest(payload: Record<string, unknown>): string {
  const canonical = JSON.stringify(
    Object.keys(payload)
      .sort()
      .map((key) => [key, payload[key] ?? null]),
  );
  return createHash('sha256').update(canonical).digest('hex');
}

/**
 * Same intent id + same digest replays the stored outcome; same intent id
 * with a different digest is a conflict, never a second effect.
 */
export function assertIntentReplay(
  stored: { request_digest: string } | null,
  digest: string,
): boolean {
  if (!stored) return false;
  if (stored.request_digest !== digest) {
    throw new DomainException(
      ErrorCode.ASSET_INTENT_CONFLICT,
      'This intent id was already used with a different request.',
    );
  }
  return true;
}

/**
 * API_DESIGN_SPEC:38: the key is "bound to the catalogue operation,
 * actor/scope, `intent_id` and effect-defining digest". A stored intent is
 * replayed only to the actor who recorded it; the same intent from another
 * actor is the same conflict as a different request, never the stored answer.
 */
export function assertActorIntentReplay(
  stored: { request_digest: string } | null,
  digest: string,
  recordedBy: string | undefined,
  actorId: string,
): boolean {
  if (stored && recordedBy !== actorId) {
    throw new DomainException(
      ErrorCode.ASSET_INTENT_CONFLICT,
      'This intent id was already used with a different request.',
    );
  }
  return assertIntentReplay(stored, digest);
}

/** In-transaction audit event; carries only ids and the event name. */
export async function writeJourneyAudit(
  tx: Prisma.TransactionClient,
  scope: JourneyScope,
  action: string,
  resourceType: string,
  resourceId: string,
  changes: Record<string, string | number | boolean | null> = {},
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: scope.tenantId,
      user_id: scope.actorId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      status: 'success',
      changes: { organization_id: scope.organizationId, ...changes },
    },
  });
}
