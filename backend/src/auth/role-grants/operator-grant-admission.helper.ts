/**
 * CTO ruling 2026-12-29 (cloud b1229-b3): a declared route also admits the
 * holder of the STORED platform-operator grant, with a proven second factor.
 * The grant is read on every request (INV-AUTHZ-044); a role label admits
 * nothing here, and a support session is never admitted.
 */
import { SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { isImpersonatedRequest } from '../../common/request-identity';
import type { PrismaService } from '../../prisma/prisma.service';
import { requireRequestSnapshot } from '../request-authorization-snapshot.helper';
import type { RoleScopedRequest } from '../roles.guard';
import { holdsLivePlatformOperator } from './role-grant.resolver';

export const STORED_OPERATOR_ROUTE = 'storedPlatformOperatorRoute';

/** The route's own capability check still decides which act is allowed. */
export const AdmitsStoredPlatformOperator = () =>
  SetMetadata(STORED_OPERATOR_ROUTE, true);

/** A missing or foreign snapshot proves no second factor. */
function secondFactorProven(request: object, principalId: string): boolean {
  try {
    const snapshot = requireRequestSnapshot(request);
    return (
      snapshot.subjectId === principalId && snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/** A live stored operator grant, for a second-factor session of its holder. */
export async function holdsStoredOperatorGrant(
  prisma: PrismaService,
  request: object | undefined,
  principalId: string,
): Promise<boolean> {
  if (
    !request ||
    isImpersonatedRequest(request) ||
    !secondFactorProven(request, principalId)
  )
    return false;
  return holdsLivePlatformOperator(prisma, principalId);
}

/** RolesGuard's door: false unless the handler declares it. */
export async function admitStoredPlatformOperator(
  deps: { reflector: Reflector; prisma: PrismaService },
  context: ExecutionContext,
  request: RoleScopedRequest,
  principal: { userId: string },
): Promise<boolean> {
  const declared = deps.reflector.getAllAndOverride<boolean>(
    STORED_OPERATOR_ROUTE,
    [context.getHandler(), context.getClass()],
  );
  if (declared !== true) return false;
  return holdsStoredOperatorGrant(deps.prisma, request, principal.userId);
}
