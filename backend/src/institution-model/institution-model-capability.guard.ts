import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { requireSchoolCapability } from '../auth/role-grants/school-capability-holding.helper';
import { PrismaService } from '../prisma/prisma.service';

const CAPABILITY_KEY = 'institutionModelCapability';

export type InstitutionModelCapabilityId =
  | 'institution_model.source_claim.record'
  | 'institution_model.source_claim.replay'
  | 'institution_model.outcome_approval.record'
  | 'institution_model.outcome_access.read'
  | 'institution_model.message_consent.record'
  | 'institution_model.thank_you.queue'
  | 'institution_model.thank_you.dispatch';

/** Where a route's handler reads the school it acts on. */
type SchoolSource = 'query' | 'body';

interface RouteGrant {
  capability: InstitutionModelCapabilityId;
  schoolIn: SchoolSource;
}

/**
 * The named school grant a route needs (feature 62, ITEM44-ROUTE-GRANTS), and
 * where its handler reads the school: `query` for @Query(), `body` for @Body().
 */
export const InstitutionModelCapability = (
  capability: InstitutionModelCapabilityId,
  schoolIn: SchoolSource,
) =>
  SetMetadata(CAPABILITY_KEY, {
    capability,
    schoolIn,
  } satisfies RouteGrant);

interface GuardedRequest {
  query?: Record<string, unknown>;
  body?: Record<string, unknown>;
  user?: {
    sub?: string;
    tenant_id?: string;
    actorSub?: string;
    impersonationSessionId?: string;
  };
}

/** True only when this session's one snapshot proved a second factor. */
function secondFactorProven(req: GuardedRequest): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return (
      snapshot.subjectId === req.user?.sub &&
      snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/**
 * Admits only a holder of the route's capability at the school the request
 * names, decided by the one reader (feature 30 FR-072). The school is read from
 * the source the handler declares, never chosen by the request method: a GET
 * handler also serves HEAD. A handler with no declared capability, or a request
 * naming no school, is refused.
 */
@Injectable()
export class InstitutionModelCapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const route = this.reflector.get<RouteGrant | undefined>(
      CAPABILITY_KEY,
      context.getHandler(),
    );
    const req = context.switchToHttp().getRequest<GuardedRequest>();
    const school = route && req[route.schoolIn]?.organization_id;
    if (!route || typeof school !== 'string' || school === '') {
      throw new ForbiddenException(
        'The capability for this operation is not granted.',
      );
    }
    await requireSchoolCapability(
      req,
      school,
      route.capability,
      this.prisma,
      secondFactorProven(req),
    );
    return true;
  }
}
