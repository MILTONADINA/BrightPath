import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';

/** Request fields this guard attaches, and only on the grant path. */
export interface StudentsListReadRequest extends RoleScopedRequest {
  /**
   * INV-AUTHZ-046: the schools of the live BP-LEARNER-ONBOARD-BATCH-001 grant
   * that admitted this read. Absent whenever the label path admitted, so a
   * label caller's list scope cannot be widened by it.
   */
  studentsListGrantSchools?: readonly string[];
}

/**
 * INV-AUTHZ-046: GET /students is the read-back of the learner onboarding
 * batch (the committed learner must appear in the list). The admission is
 * additive: a label caller keeps exactly the RolesGuard decision and school
 * scope it has today, and a grant-only caller (the school administrator of
 * OWNER-GRANT-001 holds a live grant and no user_roles row) is admitted only
 * by a live grant of that ONE operation, in the schools of that grant.
 * Impersonated grant use is refused by the capability guard.
 */
@Injectable()
export class StudentsListReadGuard implements CanActivate {
  private readonly roles: RolesGuard;
  private readonly grants: SchoolCapabilityGuard;

  constructor(reflector: Reflector, prisma: PrismaService) {
    this.roles = new RolesGuard(reflector, prisma);
    this.grants = new SchoolCapabilityGuard(reflector, prisma);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<StudentsListReadRequest>();
    if (isImpersonatedRequest(req)) {
      return this.grants.canActivate(context);
    }
    try {
      if (await this.roles.canActivate(context)) return true;
    } catch (error) {
      if (!(error instanceof ForbiddenException)) throw error;
    }
    const admitted = await this.grants.canActivate(context);
    // The capability guard published exactly the granted schools as the
    // request scope; this read keeps those and nothing else.
    req.studentsListGrantSchools = [
      ...(req.organizationScope?.organizationIds ?? []),
    ];
    return admitted;
  }
}
