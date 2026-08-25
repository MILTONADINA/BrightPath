import {
  Injectable,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { assignPrincipalHod } from './principal-hod-assignment.helper';
import {
  loadOrphanedHods,
  type OrphanedHodPage,
} from './principal-hod-orphans.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** Tenant-scoped HOD assignment and orphan-audit operations. */
@Injectable()
export class PrincipalHodService {
  constructor(private readonly prisma: PrismaService) {}

  /** Atomically transfers authoritative headship and its audit history. */
  async assignHod(
    tenantId: string,
    departmentId: string,
    userId: string,
    actorUserId: string,
    actorScope: ActorOrganizationScope | undefined,
    reason?: string,
  ) {
    if (!tenantId) throw new BadRequestException('Tenant context required');
    if (!actorUserId) throw new BadRequestException('Actor context required');
    if (!actorScope)
      throw new ForbiddenException('Organization scope is required');
    return assignPrincipalHod(this.prisma, {
      tenantId,
      departmentId,
      userId,
      actorUserId,
      actorScope,
      reason,
      localDate: await resolveTenantLocalDate(this.prisma, tenantId),
    });
  }

  /** Complete DB anti-join of HOD-role users without an active assignment. */
  orphanedHods(
    tenantId: string,
    actorScope: ActorOrganizationScope | undefined,
    query?: { cursor?: string; limit?: number },
  ): Promise<OrphanedHodPage> {
    return loadOrphanedHods(this.prisma, tenantId, actorScope, query);
  }
}
