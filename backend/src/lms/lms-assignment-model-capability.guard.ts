import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isUUID } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LMS_CAPABILITY_GRANT_SOURCE,
  type LmsAssignmentModelCapability,
  type LmsCapabilityGrantSource,
} from '../common/capabilities/lms-assignment-model.capabilities';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

export const LMS_ASSIGNMENT_MODEL_CAPABILITY_KEY =
  'lms_assignment_model_capability';

/** Require one exact capability grant on a route (deny-by-default). */
export const RequireLmsAssignmentModelCapability = (
  capability: LmsAssignmentModelCapability,
) => SetMetadata(LMS_ASSIGNMENT_MODEL_CAPABILITY_KEY, capability);

/** The guard's one answer, also declared by the routes that admit on a grant. */
export function assignmentCapabilityDenied(): DomainException {
  return new DomainException(
    ErrorCode.LMS_CAPABILITY_DENIED,
    'This operation is not available to you',
  );
}

/**
 * Fails closed: a route that names a capability is reachable only when the grant
 * source confirms the exact grant for the verified principal and tenant, at the
 * school of the assignment named by the route (FR-008). A missing principal,
 * tenant, school or capability annotation is a refusal, never a pass.
 */
@Injectable()
export class LmsAssignmentModelCapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(LMS_CAPABILITY_GRANT_SOURCE)
    private readonly grants: LmsCapabilityGrantSource,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.getAllAndOverride<
      LmsAssignmentModelCapability | undefined
    >(LMS_ASSIGNMENT_MODEL_CAPABILITY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    const userId = req.user?.sub;
    const tenantId = req.tenantId ?? req.user?.tenant_id;
    const organizationId =
      capability !== undefined && !!userId && !!tenantId
        ? await this.assignmentSchool(tenantId, req.params?.id)
        : null;
    const granted =
      capability !== undefined &&
      !!userId &&
      !!tenantId &&
      !!organizationId &&
      (await this.grants.has({
        tenantId,
        organizationId,
        userId,
        capability,
      }));
    if (!granted) {
      throw assignmentCapabilityDenied();
    }
    return true;
  }

  /** Guards run before the route pipes, so the id is checked here too. */
  private async assignmentSchool(
    tenantId: string,
    id: unknown,
  ): Promise<string | null> {
    if (typeof id !== 'string' || !isUUID(id)) return null;
    const row = await this.prisma.lms_assignments.findFirst({
      where: { id, tenant_id: tenantId },
      select: { organization_id: true },
    });
    return row?.organization_id ?? null;
  }
}
