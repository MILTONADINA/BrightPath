import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  grantSchools,
  type SchoolCapabilityGrant,
} from '../auth/role-grants/school-capability-grants.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { grantedCohortWhere } from './attendance-grant-cohort.helper';
import { pageOf } from './attendance-page.helper';
import type { CommittedSessionsPageDto } from './dto/attendance-commit-list.dto';

/** Only the teacher role holds correction; assigned classes are far below this. */
const CLASS_CAP = 1000;

/**
 * Feature 31 FR-044 (J044): the committed sessions the caller may correct.
 * Schools and classes come from the stored grants and assignments; every query carries
 * the tenant (service_role bypasses RLS).
 */
@Injectable()
export class AttendanceCommitListService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    actorId: string,
    tenantId: string,
    grants: readonly SchoolCapabilityGrant[],
    limit = 25,
    after?: string,
  ): Promise<CommittedSessionsPageDto> {
    const covered = {
      tenant_id: tenantId,
      status: 'committed',
      organization_id: { in: grantSchools(grants) },
      cohort_id: {
        in: await this.cohortIds(actorId, tenantId, grants),
      },
    };
    const rows = await this.prisma.attendance_sessions.findMany({
      where: after
        ? { AND: [covered, await this.below(covered, after)] }
        : covered,
      select: {
        id: true,
        cohort_id: true,
        session_date: true,
        configured_session_id: true,
      },
      orderBy: [{ session_date: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const page = pageOf(rows, limit, (row) => row.id);
    const names = await this.classNames(
      tenantId,
      page.data.map((row) => row.cohort_id),
    );
    return {
      ...page,
      data: page.data.map((row) => ({
        session_id: row.id,
        cohort_id: row.cohort_id,
        class_name: names.get(row.cohort_id) ?? null,
        session_date: row.session_date.toISOString().slice(0, 10),
        configured_session_id: row.configured_session_id,
      })),
    };
  }

  /** The classes the grants cover now: a teacher's assigned ones (FR-039). */
  private async cohortIds(
    actorId: string,
    tenantId: string,
    grants: readonly SchoolCapabilityGrant[],
  ): Promise<string[]> {
    const classes = await this.prisma.classes.findMany({
      where: await grantedCohortWhere(this.prisma, actorId, tenantId, grants),
      select: { id: true },
      orderBy: { id: 'asc' },
      take: CLASS_CAP,
    });
    return classes.map((row) => row.id);
  }

  /** Keyset bound: a cursor the caller's scope does not cover is invalid. */
  private async below(
    covered: Prisma.attendance_sessionsWhereInput,
    after: string,
  ) {
    const cursor = await this.prisma.attendance_sessions.findFirst({
      where: { AND: [covered, { id: after }] },
      select: { id: true, session_date: true },
    });
    if (!cursor) {
      throw new DomainException(
        ErrorCode.PAGE_CURSOR_INVALID,
        'This page cursor is not valid for this query. Run the query again.',
      );
    }
    return {
      OR: [
        { session_date: { lt: cursor.session_date } },
        { session_date: cursor.session_date, id: { lt: cursor.id } },
      ],
    };
  }

  private async classNames(tenantId: string, ids: string[]) {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map<string, string>();
    const classes = await this.prisma.classes.findMany({
      where: { tenant_id: tenantId, id: { in: unique } },
      select: { id: true, name: true },
      take: unique.length,
    });
    return new Map(classes.map((row) => [row.id, row.name]));
  }
}
