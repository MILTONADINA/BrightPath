import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { schoolGrantActor } from '../common/school-grant-actor.helper';
import { PrismaService } from '../prisma/prisma.service';

/** FR-034: StoredSchoolCapabilityGuard admits the named grant first. Its
 * variadic form means OR, so intersect the data grant here, school by school.
 * Both report queries are restricted to the one mapped kind below. */
export const RETAINED_READ_KIND = 'finance.export';

@Injectable()
export class RetainedReportDataGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<SchoolCapabilityRequest>();
    const { tenantId, userId, scope } = schoolGrantActor(req);
    const snapshot = requireRequestSnapshot(req);
    const schools = await schoolsHolding(
      tenantId,
      userId,
      'finance.export.retrieve',
      new Date(),
      this.prisma,
      snapshot.subjectId === userId && snapshot.mfa.sessionProven,
    );
    const organizationIds = schools.filter((id) =>
      scope.organizationIds.includes(id),
    );
    if (!organizationIds.length)
      throw new ForbiddenException('Report access denied');
    req.organizationScope = { tenantWide: false, organizationIds };
    return true;
  }
}
