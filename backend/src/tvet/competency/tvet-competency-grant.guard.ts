import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isUUID } from 'class-validator';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import type { TvetCompetencyOperation } from '../../common/capabilities/tvet-competency.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../../common/request-identity';
import { PrismaService } from '../../prisma/prisma.service';

interface RouteGrant {
  operation: TvetCompetencyOperation;
  schoolIn: 'query' | 'body';
}

const KEY = 'tvetCompetencyGrant';

/** The named capability a route needs, and where it names its school. */
export const TvetCompetencyGrant = (
  schoolIn: RouteGrant['schoolIn'],
  operation: TvetCompetencyOperation,
) => SetMetadata(KEY, { operation, schoolIn } satisfies RouteGrant);

export interface TvetCompetencyGrantedRequest {
  tvetCompetencyGrant?: {
    organizationId: string;
    operation: TvetCompetencyOperation;
  };
}

type GuardedRequest = Parameters<typeof requestGrantPrincipalId>[0] &
  TvetCompetencyGrantedRequest & {
    query?: Record<string, unknown>;
    body?: Record<string, unknown>;
  };

/** True only when this session's one snapshot proved a second factor. */
function secondFactorProven(req: object, principalId: string): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return (
      snapshot.subjectId === principalId && snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/**
 * INV-AUTHZ-599: admits only a holder of the stored named grant at the school
 * the request names (the one reader, feature 30 FR-072), which also refuses a
 * support session and raises the step-up before anything is written. A route
 * that declares no capability is refused.
 */
@Injectable()
export class TvetCompetencyGrantGuard implements CanActivate {
  private readonly logger = new Logger('authz.grant.denied');

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const route = this.reflector.get<RouteGrant | undefined>(
      KEY,
      context.getHandler(),
    );
    const req = context.switchToHttp().getRequest<GuardedRequest>();
    const userId = requestGrantPrincipalId(req);
    const tenantId = requestTenantId(req);
    const school = route && req[route.schoolIn]?.organization_id;
    if (!route || typeof school !== 'string' || !isUUID(school)) this.refuse();
    const held = await holdsCapability(
      tenantId,
      school,
      route.operation,
      userId,
      new Date(),
      this.prisma,
      secondFactorProven(req, userId),
    );
    if (!held) this.refuse();
    req.tvetCompetencyGrant = {
      organizationId: school,
      operation: route.operation,
    };
    return true;
  }

  private refuse(): never {
    this.logger.warn('denied capability=tvet.competency');
    throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  }
}
