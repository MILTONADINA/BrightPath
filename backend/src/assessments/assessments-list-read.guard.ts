import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';

/** Request fields this guard attaches, and only on the grant path. */
export interface AssessmentListReadRequest extends RoleScopedRequest {
  /**
   * INV-AUTHZ-046: the schools of the live publication-duty grant that admitted
   * this list read. Absent whenever the label path admitted, so a label
   * caller's list scope cannot be widened by it.
   */
  assessmentsListGrantSchools?: readonly string[];
}

/**
 * INV-AUTHZ-046: GET /assessments is the input reference of the publication
 * duties (approve, publish, correct, withdraw) — the grades manager lists the
 * assessments whose publication the administrator manages. The admission is
 * additive: a label caller keeps exactly the RolesGuard decision and school
 * scope it has today, and a grant-only caller (a live grant and no user_roles
 * row) is admitted only by a live grant of one of those duties, in the schools
 * of that grant. Impersonated grant use is refused by the capability guard.
 */
@Injectable()
export class AssessmentListReadGuard implements CanActivate {
  private readonly roles: RolesGuard;
  private readonly grants: SchoolCapabilityGuard;

  constructor(reflector: Reflector, prisma: PrismaService) {
    this.roles = new RolesGuard(reflector, prisma);
    this.grants = new SchoolCapabilityGuard(reflector, prisma);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AssessmentListReadRequest>();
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
    req.assessmentsListGrantSchools = [
      ...(req.organizationScope?.organizationIds ?? []),
    ];
    return admitted;
  }
}
