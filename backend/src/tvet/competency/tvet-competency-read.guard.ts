import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { schoolsWhereCapabilityHeld } from '../../auth/role-grants/school-capability-holding.helper';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { requestGrantPrincipalId } from '../../common/request-identity';
import { requireTenantId } from '../../common/require-tenant-id';
import { PrismaService } from '../../prisma/prisma.service';

/** Feature 91 read routes: each names one stored school capability. */
export type TvetCompetencyReadCapability =
  | 'tvet.competency.rule_version.read'
  | 'tvet.competency.attempt.read'
  | 'tvet.competency.award.decision.read';

const READ_CAPABILITY_KEY = 'tvetCompetencyReadCapability';

export const RequiresTvetCompetencyRead = (id: TvetCompetencyReadCapability) =>
  SetMetadata(READ_CAPABILITY_KEY, id);

export interface TvetCompetencyReadRequest {
  user?: {
    sub?: string | null;
    tenant_id?: string | null;
    actorSub?: string | null;
    impersonationSessionId?: string | null;
  };
  organizationScope?: ActorOrganizationScope;
}

/**
 * Admits only the holder of a stored grant of the declared capability; no role
 * label is read. The request scope becomes exactly the schools that hold it.
 * A handler that declares none, and an impersonated session, are refused.
 */
@Injectable()
export class TvetCompetencyReadGuard implements CanActivate {
  private readonly logger = new Logger('authz.grant.denied');

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const needed = this.reflector.get<TvetCompetencyReadCapability | undefined>(
      READ_CAPABILITY_KEY,
      context.getHandler(),
    );
    const req = context.switchToHttp().getRequest<TvetCompetencyReadRequest>();
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requestGrantPrincipalId(req);
    const schools = needed
      ? await schoolsWhereCapabilityHeld(
          tenantId,
          needed,
          actorId,
          new Date(),
          this.prisma,
        )
      : [];
    if (schools.length === 0) {
      this.logger.warn(`denied capability=${needed ?? 'undeclared'}`);
      throw new ForbiddenException(
        'The capability for this operation is not granted.',
      );
    }
    req.organizationScope = { tenantWide: false, organizationIds: schools };
    return true;
  }
}
