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
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../../common/request-identity';
import { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencySchool } from './tvet-competency-scope';

export type TvetAccommodationCapability =
  'tvet.accommodation.read' | 'tvet.competency.accommodation.approve';

interface RouteGrant {
  anyOf: readonly TvetAccommodationCapability[];
  schoolIn: 'query' | 'body';
}

const KEY = 'tvetAccommodationGrant';

/** The grants (any one suffices) and where the route names its school. */
export const TvetAccommodationGrant = (
  schoolIn: RouteGrant['schoolIn'],
  ...anyOf: TvetAccommodationCapability[]
) => SetMetadata(KEY, { anyOf, schoolIn } satisfies RouteGrant);

export type TvetAccommodationRequestContext = Parameters<
  typeof requestGrantPrincipalId
>[0] & {
  query?: Record<string, unknown>;
  body?: Record<string, unknown>;
  accommodationCaller?: TvetCompetencySchool & { userId: string };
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
 * Feature 91 FR-023: admits only a holder of a stored named grant at the school
 * the request names, decided by the one reader (feature 30 FR-072). A support
 * session is refused, and a route that declares no grant is refused.
 */
@Injectable()
export class TvetAccommodationGrantGuard implements CanActivate {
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
    const req = context
      .switchToHttp()
      .getRequest<TvetAccommodationRequestContext>();
    const userId = requestGrantPrincipalId(req);
    const tenantId = requestTenantId(req);
    const school = route && req[route.schoolIn]?.organization_id;
    if (!route || typeof school !== 'string' || !isUUID(school)) this.refuse();
    let stepUp: DomainException | undefined;
    for (const capability of route.anyOf) {
      try {
        const held = await holdsCapability(
          tenantId,
          school,
          capability,
          userId,
          new Date(),
          this.prisma,
          secondFactorProven(req, userId),
        );
        if (held) {
          req.accommodationCaller = {
            tenantId,
            organizationId: school,
            userId,
          };
          return true;
        }
      } catch (error) {
        if (
          !(error instanceof DomainException) ||
          error.code !== ErrorCode.SECURITY_STEP_UP_REQUIRED
        )
          throw error;
        stepUp = error;
      }
    }
    if (stepUp) throw stepUp;
    this.refuse();
  }

  private refuse(): never {
    this.logger.warn('denied capability=tvet.accommodation');
    throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  }
}
