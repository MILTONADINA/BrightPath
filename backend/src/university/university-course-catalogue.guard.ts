import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ErrorCode } from '../common/errors/error-codes';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';

export type CourseDuty =
  | 'university.course.draft'
  | 'university.course.publish'
  | 'academic.structure.manage'
  | 'academic.timetable.manage'
  | 'tertiary.course_offering.draft'
  | 'tertiary.course_offering.publish';

const KEY = 'universityCourseDuties';

/** The named school grants of a route; holding any one of them admits. */
export const CourseDuties = (...duties: CourseDuty[]) =>
  SetMetadata(KEY, duties);

/**
 * Feature 88 FR-025: only the stored named grant admits, decided by the one
 * reader (feature 30 FR-072). No role label is read. A support session is
 * refused before any read. The request school scope becomes the holding
 * schools.
 */
@Injectable()
export class UniversityCourseCatalogueGuard implements CanActivate {
  private readonly logger = new Logger('authz.grant.denied');

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const duties =
      this.reflector.get<CourseDuty[] | undefined>(KEY, context.getHandler()) ??
      [];
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const principalId = requestGrantPrincipalId(request);
    const tenantId = requestTenantId(request);
    const snapshot = await requestAuthorizationSnapshot(this.prisma, request);
    const schools = new Set<string>();
    let refusal: Error | undefined;
    if (snapshot?.principalTenantId === tenantId) {
      for (const duty of duties) {
        try {
          const held = await schoolsHolding(
            tenantId,
            principalId,
            duty,
            new Date(),
            this.prisma,
            snapshot.mfa.sessionProven === true,
          );
          held.forEach((school) => schools.add(school));
        } catch (error) {
          if (!(error instanceof Error)) throw error;
          refusal = error;
        }
      }
    }
    if (schools.size === 0) {
      this.logger.warn(`denied capability=${duties.join('|') || 'undeclared'}`);
      if (refusal) throw refusal;
      throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    }
    request.tenantId = tenantId;
    request.organizationScope = {
      tenantWide: false,
      organizationIds: [...schools],
    };
    return true;
  }
}
