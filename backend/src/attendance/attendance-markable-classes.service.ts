import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AppRole } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorRoleRows,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import { resolveAttendanceClassOrganizationFromSnapshot } from './attendance-class-ownership.helper';

interface MarkableClassesPage {
  data: Array<{ id: string }>;
  meta: { page: number; limit: number; hasMore: boolean };
}

/**
 * Lists only class ids accepted by the canonical attendance write guard.
 *
 * The candidate scan is tenant-bounded and authorization is not reimplemented
 * here: every returned id has passed the same predicate as `assertCanMarkClass`
 * (used by online marking and offline replay), evaluated against one per-request
 * snapshot of the caller's role rows instead of one lookup per class. Raw candidates are scanned in
 * batches until the requested authorized page (plus one look-ahead row) is
 * filled. Slicing a raw page before authorization makes page 1 hide valid
 * classes behind unauthorized rows and reports a false `hasMore` value.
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
    const normalizedLimit = Math.max(1, limit);
    const targetStart = Math.max(0, page - 1) * normalizedLimit;
    const targetCount = targetStart + normalizedLimit + 1;
    const batchSize = 100;
    const authorized: Array<{ id: string }> = [];
    // The caller's role rows are one fact per request: fetch once, then apply
    // the same class predicate to every candidate (was one query per class).
    const roleRows: ActorRoleRow[] = await resolveActorRoleRows(
      this.prisma,
      tenantId,
      userId,
    );
    let offset = 0;
    let exhausted = false;

    while (!exhausted && authorized.length < targetCount) {
      const candidates = await this.prisma.classes.findMany({
        where: { tenant_id: tenantId },
        select: { id: true },
        orderBy: { id: 'asc' },
        skip: offset,
        take: batchSize,
      });
      offset += candidates.length;
      exhausted = candidates.length < batchSize;
      for (const candidate of candidates) {
        try {
          await resolveAttendanceClassOrganizationFromSnapshot(
            this.prisma,
            userId,
            candidate.id,
            tenantId,
            roleRows,
            [...roles],
          );
          authorized.push(candidate);
        } catch (error) {
          if (!(error instanceof ForbiddenException)) throw error;
        }
        if (authorized.length >= targetCount) break;
      }
    }

    const data = authorized.slice(targetStart, targetStart + normalizedLimit);
    return {
      data,
      meta: {
        page,
        limit: normalizedLimit,
        hasMore: authorized.length > targetStart + normalizedLimit,
      },
    };
  }
}
