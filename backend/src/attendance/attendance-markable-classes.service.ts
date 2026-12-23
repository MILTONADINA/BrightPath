import { Injectable } from '@nestjs/common';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import { PrismaService } from '../prisma/prisma.service';
import { grantedCohortWhere } from './attendance-grant-cohort.helper';

interface MarkableClassesPage {
  data: Array<{
    id: string;
    name: string;
    code: string | null;
    capacity: number | null;
  }>;
  meta: {
    page: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}

/**
 * Feature 31 FR-039: the classes the caller may mark, which are the cohorts a
 * configured commit would admit. Tenant and school come from the grants the
 * route guard read from the grant store; no role label row is read. The answer
 * is a keyset (class id) page of the current academic year, at most `limit`
 * classes. FR-040: each carries what shows it (name, code, capacity) and no
 * person.
 */
@Injectable()
export class AttendanceMarkableClassesService {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    userId: string,
    tenantId: string,
    grants: readonly SchoolCapabilityGrant[],
    page: number,
    limit: number,
    cursor?: string,
  ): Promise<MarkableClassesPage> {
    const size = Math.max(1, limit);
    const where = await grantedCohortWhere(
      this.prisma,
      userId,
      tenantId,
      grants,
    );
    const rows = await this.prisma.classes.findMany({
      where: {
        ...where,
        academic_years: { tenant_id: tenantId, is_current: true },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: { id: true, name: true, code: true, capacity: true },
      orderBy: { id: 'asc' },
      // A cursor names where the page starts; `page` only offsets without one.
      skip: cursor ? 0 : Math.max(0, page - 1) * size,
      take: size + 1,
    });
    const data = rows.slice(0, size);
    const hasMore = rows.length > size;
    return {
      data,
      meta: {
        page,
        limit: size,
        hasMore,
        nextCursor: hasMore ? data[data.length - 1].id : null,
      },
    };
  }
}
