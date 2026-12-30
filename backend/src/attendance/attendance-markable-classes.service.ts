import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AppRole } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorRoleRows,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import { resolveAttendanceClassOrganizationFromSnapshot } from './attendance-class-ownership.helper';
import { requireAttendanceCaptureGrants } from './attendance-capture-grant.helper';

interface MarkableClassesPage {
  data: Array<{ id: string; name: string }>;
  meta: {
    page: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}

/**
 * Lists only the classes (id and name) accepted by the canonical attendance
 * write guard. The name travels with the id so the marking screen needs no
 * second class list (BM-229). This route has no release catalogue row.
 *
 * The candidate scan predicates the tenant, the schools where the caller holds
 * a live attendance-capture grant (read from the grant store, never from a
 * client value) and the tenant's current academic year; a caller with no grant
 * is refused before any class is read. The answer is a keyset (class id)
 * cursor page of at most `limit` classes. Authorization is not reimplemented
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
    cursor?: string,
  ): Promise<MarkableClassesPage> {
    const normalizedLimit = Math.max(1, limit);
    const captureGrants = await requireAttendanceCaptureGrants(
      this.prisma,
      userId,
      tenantId,
    );
    const schoolIds = [...new Set(captureGrants.map((g) => g.organizationId))];
    // A cursor names where the page starts; `page` only offsets without one.
    const targetStart = cursor ? 0 : Math.max(0, page - 1) * normalizedLimit;
    const targetCount = targetStart + normalizedLimit + 1;
    const batchSize = 100;
    const authorized: Array<{ id: string; name: string }> = [];
    // The caller's role rows are one fact per request: fetch once, then apply
    // the same class predicate to every candidate (was one query per class).
    const roleRows: ActorRoleRow[] = await resolveActorRoleRows(
      this.prisma,
      tenantId,
      userId,
    );
    let lastId = cursor;
    let exhausted = false;

    while (!exhausted && authorized.length < targetCount) {
      const candidates = await this.prisma.classes.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: { in: schoolIds },
          academic_years: { tenant_id: tenantId, is_current: true },
          ...(lastId ? { id: { gt: lastId } } : {}),
        },
        select: { id: true, name: true },
        orderBy: { id: 'asc' },
        take: batchSize,
      });
      if (candidates.length > 0) lastId = candidates[candidates.length - 1].id;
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
            captureGrants,
          );
          authorized.push(candidate);
        } catch (error) {
          if (!(error instanceof ForbiddenException)) throw error;
        }
        if (authorized.length >= targetCount) break;
      }
    }

    const data = authorized.slice(targetStart, targetStart + normalizedLimit);
    const hasMore = authorized.length > targetStart + normalizedLimit;
    return {
      data,
      meta: {
        page,
        limit: normalizedLimit,
        hasMore,
        nextCursor: hasMore ? data[data.length - 1].id : null,
      },
    };
  }
}
