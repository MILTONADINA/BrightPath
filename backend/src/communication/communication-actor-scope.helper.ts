import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type {
  ActorOrganizationScope,
  ActorRoleRow,
} from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';

export interface CommunicationActorContext {
  userId: string;
  organizationScope: ActorOrganizationScope;
  /** Immutable role/school rows that RolesGuard authorized for this route. */
  authorizedRoleRows?: readonly ActorRoleRow[];
}

export type CommunicationScopedRequest = Request & RoleScopedRequest;

export function communicationUserIdFromRequest(
  request: Pick<CommunicationScopedRequest, 'user'>,
): string {
  const userId = request.user?.sub ?? request.user?.userId;
  if (!userId) {
    throw new ForbiddenException('Communication actor identity is required');
  }
  return userId;
}

/** Build resource authority only from the authenticated, route-authorizing rows. */
export function communicationActorFromRequest(
  request: CommunicationScopedRequest,
): CommunicationActorContext {
  const userId = communicationUserIdFromRequest(request);
  if (!request.organizationScope) {
    throw new ForbiddenException('Communication actor scope is required');
  }
  return {
    userId,
    organizationScope: request.organizationScope,
    ...(request.authorizedRoleRows
      ? { authorizedRoleRows: request.authorizedRoleRows }
      : {}),
  };
}

/**
 * `communications` has no organization key. School-scoped senders may therefore
 * touch only rows they own; an explicit NULL-organization grant is the sole
 * authority that can manage the tenant-wide collection.
 */
export function communicationActorWhere(
  actor: CommunicationActorContext,
): Prisma.communicationsWhereInput {
  if (!actor.userId) {
    throw new ForbiddenException('Communication actor identity is required');
  }
  return actor.organizationScope.tenantWide ? {} : { sender_id: actor.userId };
}

/** Prove ownership (or an explicit tenant-wide grant) before delivery access. */
export async function requireCommunicationActorAccess(
  prisma: PrismaService,
  tenantId: string,
  communicationId: string,
  actor: CommunicationActorContext,
  expectedType?: string,
): Promise<{ id: string; type: string }> {
  const row = await prisma.communications.findFirst({
    where: {
      id: communicationId,
      tenant_id: tenantId,
      NOT: { status: 'deleted' },
      ...(expectedType ? { type: expectedType } : {}),
      ...communicationActorWhere(actor),
    },
    select: { id: true, type: true },
  });
  if (!row) {
    throw new NotFoundException(`Communication ${communicationId} not found`);
  }
  return row;
}

/** Strict authority predicate for resources that carry an organization key. */
export function communicationOrganizationAuthorityWhere(
  scope: ActorOrganizationScope,
): Record<string, unknown> {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

export function communicationBroadcastActorWhere(
  actor: CommunicationActorContext,
): Record<string, unknown> {
  return actor.organizationScope.tenantWide
    ? {}
    : {
        organization_id: { in: actor.organizationScope.organizationIds },
        initiated_by: actor.userId,
      };
}

/** Derive a write target without allowing a scoped role to create global data. */
export function communicationCreateOrganization(
  scope: ActorOrganizationScope | undefined,
): string | null {
  if (!scope) {
    throw new ForbiddenException(
      'Communication organization scope is required',
    );
  }
  if (scope.tenantWide) return null;
  if (scope.organizationIds.length === 1) return scope.organizationIds[0];
  if (scope.organizationIds.length === 0) {
    throw new ForbiddenException('No communication organization is authorized');
  }
  throw new BadRequestException(
    'Communication organization is ambiguous for this request',
  );
}
