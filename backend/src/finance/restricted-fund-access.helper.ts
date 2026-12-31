import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isUUID } from 'class-validator';
import { resolveStaffActor } from '../alumni/alumni-onboarding-events-contribution.helper';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { SCHOOL_GRANT_DOOR_KEY } from '../auth/role-grants/school-grant-door.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { AlumniOecGrantResolver } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Feature 48 AO-7: the second factor on the restricted fund routes. It is read
 * from this request's one authorization snapshot, never from a client value.
 */
function sessionFactorProven(req: RoleScopedRequest): boolean {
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

/** The staff actor, holding what this session's factor lets them hold. */
export function resolveFundActor(
  req: RoleScopedRequest,
  organizationId: string,
  grants: AlumniOecGrantResolver,
) {
  return resolveStaffActor(
    req,
    organizationId,
    grants,
    sessionFactorProven(req),
  );
}

/**
 * Asks a holder for the step-up before the handler, so before any write and
 * before the idempotency record: the same intent can then be sent again. It
 * admits nobody: everyone it lets through is still decided by the handler.
 */
@Injectable()
export class RestrictedFundStepUpGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.get<string | undefined>(
      SCHOOL_GRANT_DOOR_KEY,
      context.getHandler(),
    );
    const req = context.switchToHttp().getRequest<
      RoleScopedRequest & {
        body?: { organization_id?: unknown };
        query?: { organization_id?: unknown };
      }
    >();
    const { sub, tenant_id } = req.user ?? {};
    // Guards run before the DTO pipe, which refuses anything else.
    const school: unknown =
      req.body?.organization_id ?? req.query?.organization_id;
    if (!capability || !sub || !tenant_id || isImpersonatedRequest(req))
      return true;
    if (typeof school !== 'string' || !isUUID(school)) return true;
    // Throws SECURITY.STEP_UP.REQUIRED when only the factor is missing.
    await holdsCapability(
      tenant_id,
      school,
      capability,
      sub,
      new Date(),
      this.prisma,
      sessionFactorProven(req),
    );
    return true;
  }
}
