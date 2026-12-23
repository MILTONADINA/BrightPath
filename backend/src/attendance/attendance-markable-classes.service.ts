import { Injectable } from '@nestjs/common';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import {
  decodeListCursorId,
  encodeListCursor,
  type ListCursorBinding,
} from '../common/bound-list-cursor.helper';
import { PrismaService } from '../prisma/prisma.service';
import { grantedCohortWhere } from './attendance-grant-cohort.helper';
import { pageOf, type CursorPage } from './attendance-page.helper';

export interface MarkableClass {
  id: string;
  name: string;
  code: string | null;
  capacity: number | null;
}

/**
 * Feature 31 FR-039: the classes the caller may mark, which are the cohorts a
 * configured commit would admit. Tenant and school come from the grants the
 * route guard read from the grant store; no role label row is read. The answer
 * is a LIVE_KEYSET (class id) page of the current academic year, at most
 * `limit` classes; its cursor is bound to the caller, tenant and granted
 * schools. FR-040: each class carries what shows it (name, code, capacity) and
 * no person.
 */
@Injectable()
export class AttendanceMarkableClassesService {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    userId: string,
    tenantId: string,
    grants: readonly SchoolCapabilityGrant[],
    limit: number,
    cursor?: string,
  ): Promise<CursorPage<MarkableClass>> {
    const size = Math.max(1, limit);
    const binding: ListCursorBinding & { keyKind: 'id' } = {
      endpoint: 'GET /attendance/markable-classes',
      keyKind: 'id',
      filter: { principal: userId },
      tenantId,
      schoolIds: [...new Set(grants.map((g) => g.organizationId))],
    };
    // Refused before any class is read: a cursor this caller was not given.
    const after = decodeListCursorId(cursor, binding);
    const where = await grantedCohortWhere(
      this.prisma,
      userId,
      tenantId,
      grants,
    );
    const probed = await this.prisma.classes.findMany({
      where: {
        ...where,
        academic_years: { tenant_id: tenantId, is_current: true },
        ...(after ? { id: { gt: after } } : {}),
      },
      select: { id: true, name: true, code: true, capacity: true },
      orderBy: { id: 'asc' },
      take: size + 1,
    });
    return pageOf(probed, size, (row) => encodeListCursor(row.id, binding));
  }
}
