import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../auth/roles.guard';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';

/** INV-AUTHZ-046: additive admission only for withdrawal's own read-back. */
@Injectable()
export class EnrolmentExitReadGuard implements CanActivate {
  private readonly roles: RolesGuard;
  private readonly grants: SchoolCapabilityGuard;

  constructor(reflector: Reflector, prisma: PrismaService) {
    this.roles = new RolesGuard(reflector, prisma);
    this.grants = new SchoolCapabilityGuard(reflector, prisma);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (isImpersonatedRequest(context.switchToHttp().getRequest())) {
      return this.grants.canActivate(context);
    }
    try {
      if (await this.roles.canActivate(context)) return true;
    } catch (error) {
      if (!(error instanceof ForbiddenException)) throw error;
    }
    return this.grants.canActivate(context);
  }
}
