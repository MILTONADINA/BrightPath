/**
 * FR-001 / FR-009 / FR-014: server-derived actor context and ICT leaf scope.
 *
 * Tenant, actor and the actor's leaf school come only from the verified
 * principal and server-held rows. ICT authority comes only from the grant
 * source (deny-by-default while OWNER-GRANT-001 is undecided); the legacy
 * `TECHNICIAN` role label is no longer read here. Every miss is the uniform
 * not-found; every denial is logged without identifiers or payload.
 */
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../../common/errors';
import {
  type IctCapability,
  type IctCapabilityScope,
  type IctGrantRow,
  type IctGrantSource,
  resolveIctCapabilityScope,
  scopeCoversLeaf,
} from '../../common/capabilities/ict-support.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import { SCHOOL_ROLES } from '../../auth/role-grants/first-school-role.catalogue';
import { isStaffMemberOfSchool } from '../../auth/role-grants/school-capability-holding.helper';

export interface IctActor {
  readonly tenantId: string;
  readonly actorId: string;
}

export interface IctActorContext extends IctActor {
  /** Actor's own leaf school; null when not uniquely resolvable. */
  readonly leafId: string | null;
  readonly grants: readonly IctGrantRow[];
}

type PrincipalLike = {
  sub?: string;
  tenant_id?: string;
  actorSub?: string;
  impersonationSessionId?: string;
};

const denialLogger = new Logger('IctAccess');
/** Live role grant rows looked at for the requester school. */
const ROLE_GRANT_SCAN = 100;

/**
 * Redacted denial log (FR-001, rule 8): operation family and reason class
 * only. No tenant, school, ticket or actor identifier and no payload.
 */
export function logIctDenial(operationId: string, reason: string): void {
  denialLogger.warn(
    JSON.stringify({
      event: 'ict.access.denied',
      operation: operationId,
      reason,
    }),
  );
}

export function ictNotFound(operationId: string): DomainException {
  logIctDenial(operationId, 'not_found_or_out_of_scope');
  return new DomainException(ErrorCode.ICT_RESOURCE_NOT_FOUND, 'Not found');
}

export function ictCapabilityDenied(operationId: string): DomainException {
  logIctDenial(operationId, 'capability_missing');
  return new DomainException(
    ErrorCode.ICT_CAPABILITY_DENIED,
    'This action is not available to you.',
  );
}

/**
 * Verified principal only. An impersonated session (support actor acting as
 * another user) is refused outright: ICT authority is never exercisable
 * through, or convertible into, impersonation (FR-009).
 */
export function requireIctActor(
  user: PrincipalLike | undefined,
  operationId: string,
): IctActor {
  const tenantId = user?.tenant_id;
  const actorId = user?.sub;
  if (!tenantId || !actorId) throw ictCapabilityDenied(operationId);
  if (
    user?.impersonationSessionId ||
    (user?.actorSub !== undefined && user.actorSub !== actorId)
  ) {
    throw ictCapabilityDenied(operationId);
  }
  return { tenantId, actorId };
}

/**
 * Actor's leaf for the requester path ("any enabled staff principal; leaf =
 * actor's leaf"): the school of the actor's live (non-deleted) staff record in
 * this tenant; without a record, the one school where the actor is a staff
 * member by live role grant (FR-072). No school, or more than one, means no
 * requester leaf: the actor can neither raise tickets nor see requester-own
 * tickets. Role labels are not consulted.
 */
export async function resolveActorLeaf(
  prisma: PrismaService,
  actor: IctActor,
  now = new Date(),
): Promise<string | null> {
  const staff = await prisma.staff.findFirst({
    where: {
      user_id: actor.actorId,
      tenant_id: actor.tenantId,
      deleted_at: null,
    },
    select: { organization_id: true },
  });
  return staff?.organization_id ?? roleGrantLeaf(prisma, actor, now);
}

async function roleGrantLeaf(
  prisma: PrismaService,
  { tenantId, actorId }: IctActor,
  now: Date,
): Promise<string | null> {
  const named = await prisma.access_grants.findMany({
    where: {
      tenant_id: tenantId,
      principal_id: actorId,
      scope_kind: 'SCHOOL',
      role: { in: [...SCHOOL_ROLES] },
      status: 'ACTIVE',
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
    },
    select: { organization_id: true },
    orderBy: { id: 'asc' },
    take: ROLE_GRANT_SCAN,
  });
  const schools: string[] = [];
  for (const id of new Set(named.map((row) => row.organization_id))) {
    // Revocation, profile and school liveness are the shared reader's answer.
    if (id && (await isStaffMemberOfSchool(tenantId, id, actorId, now, prisma)))
      schools.push(id);
  }
  return schools.length === 1 ? schools[0] : null;
}

export async function loadIctActorContext(
  prisma: PrismaService,
  grants: IctGrantSource,
  actor: IctActor,
): Promise<IctActorContext> {
  const [leafId, rows] = await Promise.all([
    resolveActorLeaf(prisma, actor),
    grants.listGrants(actor.tenantId, actor.actorId),
  ]);
  return { ...actor, leafId, grants: rows };
}

export function ictScope(
  ctx: IctActorContext,
  capability: IctCapability,
): IctCapabilityScope {
  return resolveIctCapabilityScope(ctx.grants, capability);
}

/** Prisma predicate for a scope: never empty-means-all. */
export function leafScopeWhere(
  scope: IctCapabilityScope,
): Prisma.ict_support_ticketsWhereInput | null {
  if (scope.tenantWide) return {};
  if (scope.organizationIds.length === 0) return null;
  return { organization_id: { in: [...scope.organizationIds] } };
}

/**
 * Ticket read predicate: tenant AND (requester = actor AND leaf = actor leaf
 * OR leaf in ict.ticket.read grant). Returns a predicate that always carries
 * tenant_id and an organization predicate.
 */
export function ticketReadWhere(
  ctx: IctActorContext,
  readScope: IctCapabilityScope,
): Prisma.ict_support_ticketsWhereInput {
  const visible: Prisma.ict_support_ticketsWhereInput[] = [];
  if (ctx.leafId) {
    visible.push({ requested_by: ctx.actorId, organization_id: ctx.leafId });
  }
  const granted = leafScopeWhere(readScope);
  if (granted) visible.push(granted);
  if (visible.length === 0) {
    return { tenant_id: ctx.tenantId, id: { in: [] } };
  }
  return { tenant_id: ctx.tenantId, AND: [{ OR: visible }] };
}

export function requireLeafCapability(
  ctx: IctActorContext,
  capability: IctCapability,
  organizationId: string,
  operationId: string,
): void {
  if (!scopeCoversLeaf(ictScope(ctx, capability), organizationId)) {
    // Uniform not-found: a technician scoped elsewhere cannot learn the ticket
    // exists (no 403-versus-404 oracle for a resource-bound operation).
    throw ictNotFound(operationId);
  }
}
