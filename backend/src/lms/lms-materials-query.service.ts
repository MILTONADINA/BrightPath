import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AppRole } from '../auth/app-roles';
import { materialAccessWhereForCaller } from './lms-material-access.helper';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import {
  MATERIAL_DETAIL_CAP,
  MATERIAL_PAGE_CAP,
  warnIfCapped,
  type CourseMaterialWithDetails,
} from './lms-materials-types';

// Re-exported so existing importers (lms.controller) keep their import path.
export type { CourseMaterialWithDetails };

@Injectable()
export class LmsMaterialsQueryService {
  constructor(private readonly prisma: PrismaService) {}

  // Staff authority is limited to the schools carried by its authorizing role
  // rows; students/parents only get published enrolled material. A dual-role
  // caller receives the union without either branch widening the other.
  async listDetailed(params: {
    tenantId: string;
    userId: string | undefined;
    userRoles: AppRole[];
    classId?: string;
    staffCapabilityRoles?: readonly string[];
  }): Promise<CourseMaterialWithDetails[]> {
    const { tenantId, userId, userRoles, classId, staffCapabilityRoles } =
      params;
    const where: Prisma.course_materialsWhereInput = { tenant_id: tenantId };
    const access = await materialAccessWhereForCaller(
      this.prisma,
      userId,
      tenantId,
      userRoles,
      staffCapabilityRoles,
    );
    if (access.length === 0) return [];
    where.AND = [{ OR: access }];

    if (classId) {
      where.class_id = classId;
    }

    const rows = await this.prisma.course_materials.findMany({
      where,
      include: {
        courses: { select: { course_name: true, course_code: true } },
      },
      orderBy: { created_at: 'desc' },
      take: MATERIAL_DETAIL_CAP,
    });
    const materials = warnIfCapped(rows, MATERIAL_DETAIL_CAP, 'listDetailed');

    return materials.map((m) => ({
      id: m.id,
      tenant_id: m.tenant_id,
      organization_id: m.organization_id,
      course_id: m.course_id,
      subject_id: m.subject_id,
      class_id: m.class_id,
      material_type: m.material_type,
      title: m.title,
      description: m.description,
      file_url: m.file_url,
      external_url: m.external_url,
      // BigInt → number (JSON can't serialize BigInt).
      file_size_bytes:
        m.file_size_bytes == null ? null : Number(m.file_size_bytes),
      duration_seconds: m.duration_seconds,
      uploaded_by: m.uploaded_by,
      visibility: m.visibility || 'students_only',
      display_order: m.display_order,
      created_at: m.created_at,
      updated_at: m.updated_at,
      courses: m.courses
        ? { name: m.courses.course_name, code: m.courses.course_code }
        : null,
    }));
  }

  // One page of raw rows for one class, gated by the caller's paired
  // staff/learner scopes. Completeness is explicit (INV-TRUTH-004): the page
  // carries meta.total (exact count, same where) and meta.hasMore/nextCursor.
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
    const limit = Math.min(Math.max(params.limit ?? 100, 1), 100);
    const where: Prisma.course_materialsWhereInput = {
      tenant_id: tenantId,
      class_id: classId,
    };
    const access = await materialAccessWhereForCaller(
      this.prisma,
      userId,
      tenantId,
      userRoles,
      staffCapabilityRoles,
    );
    if (access.length === 0) return toIdCursorPage([], limit, 0);
    where.AND = [{ OR: access }];
    const [rows, total] = await Promise.all([
      this.prisma.course_materials.findMany({
        where,
        orderBy: [
          { display_order: 'asc' },
          { created_at: 'desc' },
          { id: 'asc' },
        ],
        take: limit + 1,
        ...(params.after ? { cursor: { id: params.after }, skip: 1 } : {}),
      }),
      this.prisma.course_materials.count({ where }),
    ]);
    return toIdCursorPage(rows, limit, total);
  }

  // Raw rows for a set of courses, gated for non-staff (enrolled class +
  // published only, so a course_id alone can't leak non-enrolled classes).
  async listRawForCourses(params: {
    tenantId: string;
    userId: string | undefined;
    userRoles: AppRole[];
    courseIds: string[];
    staffCapabilityRoles?: readonly string[];
  }) {
    const { tenantId, userId, userRoles, courseIds, staffCapabilityRoles } =
      params;
    const where: Prisma.course_materialsWhereInput = {
      tenant_id: tenantId,
      course_id: { in: courseIds },
    };
    const access = await materialAccessWhereForCaller(
      this.prisma,
      userId,
      tenantId,
      userRoles,
      staffCapabilityRoles,
    );
    if (access.length === 0) return [];
    where.AND = [{ OR: access }];
    const rows = await this.prisma.course_materials.findMany({
      where,
      orderBy: [{ course_id: 'asc' }, { display_order: 'asc' }],
      take: MATERIAL_PAGE_CAP,
    });
    return warnIfCapped(rows, MATERIAL_PAGE_CAP, 'listRawForCourses');
  }
}
