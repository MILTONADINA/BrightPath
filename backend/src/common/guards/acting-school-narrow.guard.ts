import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { requestAuthorizationSnapshot } from '../../auth/request-authorization-snapshot.helper';
import type { SchoolCapabilityRequest } from '../../auth/role-grants/school-capability.guard';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Features 55 and 56: narrows the school scope a capability guard admitted to
 * the school the session acts in. Runs after that guard. A person with grants
 * at two schools reaches one at a time: the one the session header names, which
 * only ever narrows the held schools, else the session's single school. With
 * neither, or a school where the capability is not held, the request is refused.
 */
@Injectable()
export class ActingSchoolNarrowGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<SchoolCapabilityRequest>();
    const held = req.organizationScope?.organizationIds ?? [];
    const acting = await this.actingSchool(req);
    if (!acting || !held.includes(acting)) {
      throw new ForbiddenException(
        'The capability for this operation is not granted at this school.',
      );
    }
    req.organizationScope = { tenantWide: false, organizationIds: [acting] };
    return true;
  }

  private async actingSchool(
    req: SchoolCapabilityRequest,
  ): Promise<string | null> {
    const named =
      req.headers?.['x-organization-id'] ?? req.headers?.['x-school-id'];
    if (named !== undefined) return typeof named === 'string' ? named : null;
    const snapshot = await requestAuthorizationSnapshot(this.prisma, req);
    return snapshot?.leafSchoolId ?? null;
  }
}
