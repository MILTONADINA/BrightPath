import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  resolveActorOrganizationScope,
  scopeCoversRecordOrganization,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { StoredConflict } from './sync-conflict-store.helper';
import {
  SYNC_OPERATION_CATALOGUE,
  SyncOperationDescriptor,
} from './sync-operation-catalogue';
import { resolveOperationScope } from './sync-operation-school.helper';

export interface AuthorizedConflict {
  conflict: StoredConflict;
  descriptor: SyncOperationDescriptor;
}

/**
 * Loads one conflict for an actor, re-authorizing NOW (never from the authored
 * intent's old authority). Order is fixed so nothing is an oracle:
 *  1. missing, or in a school where the actor holds no role at all → 404,
 *     identical for both;
 *  2. the actor holds a role there but none authorizes the underlying domain
 *     operation any more (stale resolver authority) → 403.
 */
export async function loadAuthorizedConflict(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  conflictId: string,
): Promise<AuthorizedConflict> {
  const [conflict, held] = await Promise.all([
    prisma.sync_conflicts.findFirst({
      where: { id: conflictId, tenant_id: tenantId },
    }),
    resolveActorOrganizationScope(prisma, tenantId, userId),
  ]);
  if (
    !conflict ||
    !scopeCoversRecordOrganization(held, conflict.organization_id) ||
    !Object.prototype.hasOwnProperty.call(
      SYNC_OPERATION_CATALOGUE,
      conflict.operation_id,
    )
  ) {
    throw new NotFoundException('Conflict not found');
  }
  const descriptor =
    SYNC_OPERATION_CATALOGUE[
      conflict.operation_id as keyof typeof SYNC_OPERATION_CATALOGUE
    ];
  const scope = await resolveOperationScope(
    prisma,
    tenantId,
    userId,
    descriptor,
  );
  if (!scopeCoversRecordOrganization(scope, conflict.organization_id)) {
    throw new ForbiddenException(
      'Your authority for this operation no longer covers this conflict',
    );
  }
  return { conflict, descriptor };
}
