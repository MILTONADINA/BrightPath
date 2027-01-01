import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AcademicDutyGuard } from '../auth/role-grants/academic-duty.guard';
import { admitAcademicOperation } from '../academic-publication/academic-publication-actor.helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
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

  constructor(
    reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {
    this.roles = new RolesGuard(reflector, prisma);
    this.grants = new SchoolCapabilityGuard(reflector, prisma);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AssessmentListReadRequest>();
    if (isImpersonatedRequest(req)) {
      return this.grants.canActivate(context);
    }
    // PROVISIONAL J006: this view never falls through to the legacy audience.
    const publication = req.query?.publication;
    if (publication !== undefined) {
      if (publication !== 'approve' && publication !== 'publish')
        throw new ForbiddenException();
      await this.grants.canActivate(context);
      new AcademicDutyGuard().canActivate(context);
      const actor = await admitAcademicOperation(
        this.prisma,
        req,
        publication === 'approve' ? OPS.GRADE_DECIDE : OPS.GRADE_PUBLISH,
      );
      req.assessmentsListGrantSchools = [actor.organizationId];
      return true;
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
