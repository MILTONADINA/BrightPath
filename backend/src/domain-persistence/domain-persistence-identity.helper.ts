import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** Who is calling: JWT tenant and subject plus the route's own school scope. Never client-supplied. */
export interface DomainPersistenceActor {
  tenantId: string;
  actorId: string;
  scope: ActorOrganizationScope;
}

type ScopedRequest = {
  user?: { sub?: string | null; tenant_id?: string | null };
  organizationScope?: ActorOrganizationScope;
};

export function domainPersistenceActor(
  req: ScopedRequest,
): DomainPersistenceActor {
  return {
    tenantId: requestTenantId(req),
    actorId: requestActorId(req),
    scope: requestRoleScope(req),
  };
}

/** The platform operator: subject only; the operator never selects a tenant through its own JWT. */
export function domainPersistenceOperator(req: ScopedRequest): {
  actorId: string;
} {
  return { actorId: requestActorId(req) };
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, canonical(item)]),
    );
  }
  return value === undefined ? null : value;
}

/** Semantic request digest bound to an intent_id (SECURITY_SPEC 1.5). */
export function requestDigest(value: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(canonical(value)))
    .digest('hex');
}

/** Wrong scope, wrong tenant and missing rows answer the same opaque not-found. */
export function persistenceNotFound(what: string): DomainException {
  return new DomainException(
    ErrorCode.PERSISTENCE_RESOURCE_NOT_FOUND,
    `${what} not found`,
  );
}

/** Same intent_id, different request: never re-executed, never silently replayed. */
export function intentReused(): DomainException {
  return new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    'intent_id was already used for a different request',
  );
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
