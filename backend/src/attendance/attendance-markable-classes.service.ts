import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AppRole } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { assertCanMarkClass } from './attendance-class-ownership.helper';

interface MarkableClassesPage {
  data: Array<{ id: string }>;
  meta: { page: number; limit: number; hasMore: boolean };
}

/**
 * Lists only class ids accepted by the canonical attendance write guard.
 *
 * The candidate scan is tenant-bounded and capped at 100. Authorization is not
 * reimplemented here: every returned id has passed `assertCanMarkClass`, the
 * exact predicate used by online marking and offline replay.
 */
@Injectable()
export class AttendanceMarkableClassesService {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    userId: string,
    tenantId: string,
    roles: readonly AppRole[],
    page: number,
    limit: number,
  ): Promise<MarkableClassesPage> {
    const candidates = await this.prisma.classes.findMany({
      where: { tenant_id: tenantId },
      select: { id: true },
      orderBy: { id: 'asc' },
      skip: (page - 1) * limit,
      take: limit + 1,
    });
    const pageCandidates = candidates.slice(0, limit);
    const data: Array<{ id: string }> = [];
    for (const candidate of pageCandidates) {
      try {
        await assertCanMarkClass(this.prisma, userId, candidate.id, tenantId, [
          ...roles,
        ]);
        data.push(candidate);
      } catch (error) {
        if (!(error instanceof ForbiddenException)) throw error;
      }
    }
    return {
      data,
      meta: { page, limit, hasMore: candidates.length > limit },
    };
  }
}
