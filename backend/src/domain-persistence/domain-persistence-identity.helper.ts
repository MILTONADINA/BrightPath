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
  user?: {
    sub?: string | null;
    tenant_id?: string | null;
    actorSub?: string | null;
    impersonationSessionId?: string | null;
  };
  organizationScope?: ActorOrganizationScope;
};

/**
 * FR-013/FR-011 BP-BLUEPRINT-0040-R01/R02: a cross-tenant support identity
 * (an impersonated `sub` backed by a support actor) may not use an ordinary
 * tenant method (provision, provisioning status, archive, restore, tenant
 * config write). Only a separate purpose- and time-bound support operation
 * may act, and none is specified yet (open question: its catalogue id, scope,
 * expiry and audit contract), so every such call is denied by default.
 */
export function assertNotCrossTenantSupport(req: ScopedRequest): void {
  if (req.user?.actorSub || req.user?.impersonationSessionId) {
    throw new DomainException(
      ErrorCode.TENANT_SUPPORT_OPERATION_REQUIRED,
      'Support access needs its own purpose- and time-bound operation',
    );
  }
}

/** A tenant-scoped mutation actor: domainPersistenceActor minus any support identity. */
export function domainPersistenceMutationActor(
  req: ScopedRequest,
): DomainPersistenceActor {
  assertNotCrossTenantSupport(req);
  return domainPersistenceActor(req);
}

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
  assertNotCrossTenantSupport(req);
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
