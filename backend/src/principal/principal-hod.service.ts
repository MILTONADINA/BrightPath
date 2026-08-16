import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { assignPrincipalHod } from './principal-hod-assignment.helper';
import {
  loadOrphanedHods,
  type OrphanedHodPage,
} from './principal-hod-orphans.helper';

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
    reason?: string,
  ) {
    if (!tenantId) throw new BadRequestException('Tenant context required');
    if (!actorUserId) throw new BadRequestException('Actor context required');
    return assignPrincipalHod(this.prisma, {
      tenantId,
      departmentId,
      userId,
      actorUserId,
      reason,
      localDate: await resolveTenantLocalDate(this.prisma, tenantId),
    });
  }

  /** Complete DB anti-join of HOD-role users without an active assignment. */
  orphanedHods(
    tenantId: string,
    query?: { cursor?: string; limit?: number },
  ): Promise<OrphanedHodPage> {
    return loadOrphanedHods(this.prisma, tenantId, query);
  }
}
