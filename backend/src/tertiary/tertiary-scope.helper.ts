import { secondFactorProven } from '../auth/role-grants/session-second-factor';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import type { PrismaService } from '../prisma/prisma.service';
import { beforeEffect } from './tertiary-authority.helper';

/** Tenant, school leaf and actor every tertiary query and write is predicated on. */
export interface TertiaryCtx {
  sessionId?: string | null;
  secondFactorVerified?: boolean;
  tenantId: string;
  organizationId: string;
  actorId: string;
}

/** Who is calling, before any school is chosen. Server-derived, never client-supplied. */
export interface TertiaryActor {
  sessionId?: string | null;
  secondFactorVerified?: boolean;
  tenantId: string;
  actorId: string;
  scope: ActorOrganizationScope;
}

type ScopedRequest = {
  user?: {
    sub?: string | null;
    tenant_id?: string | null;
    sessionId?: string | null;
  };
  organizationScope?: ActorOrganizationScope;
};

/** Identity of the request: JWT tenant and subject plus the route's own school scope. */
export function tertiaryActor(req: ScopedRequest): TertiaryActor {
  return {
    tenantId: requestTenantId(req),
    actorId: requestActorId(req),
    sessionId: req.user?.sessionId,
    secondFactorVerified: secondFactorProven(req),
    scope: requestRoleScope(req),
  };
}

/** Resource opacity: a wrong-school, wrong-tenant or missing target looks the same. */
export function tertiaryNotFound(what: string): DomainException {
  return new DomainException(ErrorCode.TERTIARY_NOT_FOUND, `${what} not found`);
}

/**
 * Resolve the actor into a school-scoped context (ADR-006): the school must
 * be inside the scope the route's own role rows grant, and must exist in the
 * caller's tenant. Both failures answer the same opaque not-found.
 */
export async function resolveTertiaryCtx(
  prisma: Pick<PrismaService, 'organizations'>,
  actor: TertiaryActor,
  organizationId: string,
): Promise<TertiaryCtx> {
  if (!scopeCoversOrganization(actor.scope, organizationId)) {
    throw beforeEffect(tertiaryNotFound('School'));
  }
  const school = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: actor.tenantId },
    select: { id: true },
  });
  if (!school) throw beforeEffect(tertiaryNotFound('School'));
  return {
    tenantId: actor.tenantId,
    organizationId,
    actorId: actor.actorId,
    sessionId: actor.sessionId,
    secondFactorVerified: actor.secondFactorVerified,
  };
}

/** Predicate carried by every tertiary Prisma query. */
export function scopeWhere(ctx: TertiaryCtx): {
  tenant_id: string;
  organization_id: string;
} {
  return { tenant_id: ctx.tenantId, organization_id: ctx.organizationId };
}
