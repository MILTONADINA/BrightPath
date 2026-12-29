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

/** The named school grant a route needs (feature 62, ITEM44-ROUTE-GRANTS). */
export const InstitutionModelCapability = (
  capability: InstitutionModelCapabilityId,
) => SetMetadata(CAPABILITY_KEY, capability);

interface GuardedRequest {
  method: string;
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
 * the same place the handler reads it: the query of a GET, else the body. A
 * handler with no declared capability, or a request naming no school, is
 * refused.
 */
@Injectable()
export class InstitutionModelCapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.get<
      InstitutionModelCapabilityId | undefined
    >(CAPABILITY_KEY, context.getHandler());
    const req = context.switchToHttp().getRequest<GuardedRequest>();
    const source = req.method === 'GET' ? req.query : req.body;
    const school = source?.organization_id;
    if (!capability || typeof school !== 'string' || school === '') {
      throw new ForbiddenException(
        'The capability for this operation is not granted.',
      );
    }
    await requireSchoolCapability(
      req,
      school,
      capability,
      this.prisma,
      secondFactorProven(req),
    );
    return true;
  }
}
