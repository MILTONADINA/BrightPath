import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

/** Request fields this guard attaches, and only on the grant path. */
export interface TeacherGrantReadRequest extends RoleScopedRequest {
  /**
   * The schools of the live teacher grant that admitted this read. Absent
   * whenever the role-label path admitted, so a labelled caller keeps exactly
   * the scope it had. The handler narrows further to the caller's own classes.
   */
  teacherGrantSchools?: readonly string[];
}

/**
 * INV-AUTHZ-046 additive admission for a teacher's own supporting reads: the
 * RolesGuard decision for a labelled caller is unchanged (an impersonated one
 * included), and a caller it refuses is admitted only by a live grant of the
 * route's @SchoolCapability (a teacher duty), in that grant's schools. The
 * route's @Roles stays the label audience. Impersonated grant use is refused
 * by the capability guard. A caller neither admits receives the role refusal,
 * which carries the registered OPERATION.NOT_PERMITTED (BP-ERROR-CONTRACT-001).
 */
@Injectable()
export class TeacherGrantReadGuard implements CanActivate {
  private readonly roles: RolesGuard;
  private readonly grants: SchoolCapabilityGuard;

  constructor(reflector: Reflector, prisma: PrismaService) {
    this.roles = new RolesGuard(reflector, prisma);
    this.grants = new SchoolCapabilityGuard(reflector, prisma);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<TeacherGrantReadRequest>();
    let roleRefusal: ForbiddenException | undefined;
    try {
      if (await this.roles.canActivate(context)) return true;
    } catch (error) {
      if (!(error instanceof ForbiddenException)) throw error;
      roleRefusal = error;
    }
    let admitted: boolean;
    try {
      admitted = await this.grants.canActivate(context);
    } catch (error) {
      // A failed grant read is not a refusal and surfaces as itself.
      if (error instanceof ForbiddenException && roleRefusal) throw roleRefusal;
      throw error;
    }
    req.teacherGrantSchools = [
      ...(req.organizationScope?.organizationIds ?? []),
    ];
    return admitted;
  }
}
