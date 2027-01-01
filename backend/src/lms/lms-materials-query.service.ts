import { materialSnapshot } from './lms-material-snapshot.helper';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AppRole } from '../auth/app-roles';
import {
  hasTenantMaterialAccess,
  materialAccessWhereForCaller,
} from './lms-material-access.helper';
import { externalLabelsFor } from './lms-material-external-label.helper';
import { toCursorPage } from '../common/keyset-pagination.helper';
import {
  emptyMaterialsPage,
  materialPagingArgs,
  toDetailedMaterialRow,
  toMaterialRow,
} from './lms-materials-page.helper';
import { type CourseMaterialWithDetails } from './lms-materials-types';

// Re-exported so existing importers (lms.controller) keep their import path.
export type { CourseMaterialWithDetails };

@Injectable()
export class LmsMaterialsQueryService {
  constructor(private readonly prisma: PrismaService) {}

  // Staff: their schools' rows; learners/granted guardians: published, audience-
  // derived rows only. Keyset page (created_at desc, id desc), `total` under the
  // same where; follow meta.nextCursor until hasMore is false.
  async listDetailed(params: {
    tenantId: string;
    userId: string | undefined;
    userRoles: AppRole[];
    classId?: string;
    staffCapabilityRoles?: readonly string[];
    limit?: number;
    after?: string;
  }) {
    const { tenantId, userId, userRoles, classId, staffCapabilityRoles } =
      params;
    const { limit, cursor } = materialPagingArgs(params.limit, params.after);
    return materialSnapshot(this.prisma, userRoles, async (tx) => {
      const where: Prisma.course_materialsWhereInput = { tenant_id: tenantId };
      const access = await materialAccessWhereForCaller(
        tx,
        userId,
        tenantId,
        userRoles,
        staffCapabilityRoles,
      );
      if (access.length === 0) return emptyMaterialsPage(limit);
      where.AND = [{ OR: access }];

      if (classId) {
        where.class_id = classId;
      }

      const [rows, total] = await Promise.all([
        tx.course_materials.findMany({
          where,
          include: {
            courses: { select: { course_name: true, course_code: true } },
          },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          ...cursor,
          take: limit + 1,
        }),
        tx.course_materials.count({ where }),
      ]);
      const page = toCursorPage(rows, limit, total);
      const labels = await externalLabelsFor(tx, tenantId, page.data);
      const staff = hasTenantMaterialAccess(userRoles);

      return {
        ...page,
        data: page.data.map((m) =>
          toDetailedMaterialRow(m, labels.get(m.id), staff),
        ),
      };
    });
  }

  // Keyset page of raw rows for one class, gated by the caller's paired
  // staff/learner scopes, in the original display order (display_order asc,
  // created_at desc) plus the unique id tie-break. display_order is nullable;
  // Prisma's cursor handles NULL keys (proved on PostgreSQL 16, 250 rows, 50
  // created_at ties, 125 NULLs). `total` is counted under the same where.
  async listRawForClass(params: {
    tenantId: string;
    userId: string | undefined;
    userRoles: AppRole[];
    classId: string;
    staffCapabilityRoles?: readonly string[];
    limit?: number;
    after?: string;
  }) {
    const { tenantId, userId, userRoles, classId, staffCapabilityRoles } =
      params;
    const { limit, cursor } = materialPagingArgs(params.limit, params.after);
    return materialSnapshot(this.prisma, userRoles, async (tx) => {
      const where: Prisma.course_materialsWhereInput = {
        tenant_id: tenantId,
        class_id: classId,
      };
      const access = await materialAccessWhereForCaller(
        tx,
        userId,
        tenantId,
        userRoles,
        staffCapabilityRoles,
      );
      if (access.length === 0) return emptyMaterialsPage(limit);
      where.AND = [{ OR: access }];
      const [rows, total] = await Promise.all([
        tx.course_materials.findMany({
          where,
          orderBy: [
            { display_order: 'asc' },
            { created_at: 'desc' },
            { id: 'desc' },
          ],
          ...cursor,
          take: limit + 1,
        }),
        tx.course_materials.count({ where }),
      ]);
      const page = toCursorPage(rows, limit, total);
      return { ...page, data: page.data.map(toMaterialRow) };
    });
  }

  // Keyset page of raw rows for a set of courses, gated for non-staff (enrolled
  // class + published only, so a course_id alone can't leak non-enrolled
  // classes). `total` is counted under the same where as the page, and the
  // caller follows meta.nextCursor until hasMore is false (INV-TRUTH-004).
  async listRawForCourses(params: {
    tenantId: string;
    userId: string | undefined;
    userRoles: AppRole[];
    courseIds: string[];
    staffCapabilityRoles?: readonly string[];
    limit?: number;
    after?: string;
  }) {
    const { tenantId, userId, userRoles, courseIds, staffCapabilityRoles } =
      params;
    const { limit, cursor } = materialPagingArgs(params.limit, params.after);
    return materialSnapshot(this.prisma, userRoles, async (tx) => {
      const where: Prisma.course_materialsWhereInput = {
        tenant_id: tenantId,
        course_id: { in: courseIds },
      };
      const access = await materialAccessWhereForCaller(
        tx,
        userId,
        tenantId,
        userRoles,
        staffCapabilityRoles,
      );
      if (access.length === 0) return emptyMaterialsPage(limit);
      where.AND = [{ OR: access }];
      // Original order (course_id, display_order) plus the unique id tie-break.
      const [rows, total] = await Promise.all([
        tx.course_materials.findMany({
          where,
          orderBy: [
            { course_id: 'asc' },
            { display_order: 'asc' },
            { id: 'asc' },
          ],
          ...cursor,
          take: limit + 1,
        }),
        tx.course_materials.count({ where }),
      ]);
      const page = toCursorPage(rows, limit, total);
      return { ...page, data: page.data.map(toMaterialRow) };
    });
  }
}
