import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AppRole } from '../auth/app-roles';
import { materialAccessWhereForCaller } from './lms-material-access.helper';
import {
  materialFileFields,
  serializeMaterialRow,
} from './material-evidence.helper';
import type { CourseMaterialWithDetails } from './lms-materials-types';
import {
  DEFAULT_MATERIAL_PAGE,
  type MaterialPage,
} from './material-page.helper';
import { normalizeMaterialVisibility } from './lms-material-visibility';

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
    paging?: MaterialPage;
  }): Promise<CourseMaterialWithDetails[]> {
    const { tenantId, userId, userRoles, classId, staffCapabilityRoles } =
      params;
    const { skip, take } = params.paging ?? DEFAULT_MATERIAL_PAGE;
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
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
      skip,
      take,
    });

    return rows.map((m) => ({
      id: m.id,
      tenant_id: m.tenant_id,
      organization_id: m.organization_id,
      course_id: m.course_id,
      subject_id: m.subject_id,
      class_id: m.class_id,
      material_type: m.material_type,
      title: m.title,
      description: m.description,
      // INV-STORAGE-006: whether a file exists, never the stored key.
      ...materialFileFields(m),
      // BigInt → number (JSON can't serialize BigInt).
      file_size_bytes:
        m.file_size_bytes == null ? null : Number(m.file_size_bytes),
      duration_seconds: m.duration_seconds,
      uploaded_by: m.uploaded_by,
      visibility: normalizeMaterialVisibility(m.visibility),
      display_order: m.display_order,
      created_at: m.created_at,
      updated_at: m.updated_at,
      courses: m.courses
        ? { name: m.courses.course_name, code: m.courses.course_code }
        : null,
    }));
  }

  // Raw rows for one class, gated by the caller's paired staff/learner scopes.
  async listRawForClass(params: {
    tenantId: string;
    userId: string | undefined;
    userRoles: AppRole[];
    classId: string;
    staffCapabilityRoles?: readonly string[];
    paging?: MaterialPage;
  }) {
    const { tenantId, userId, userRoles, classId, staffCapabilityRoles } =
      params;
    const { skip, take } = params.paging ?? DEFAULT_MATERIAL_PAGE;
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
    if (access.length === 0) return [];
    where.AND = [{ OR: access }];
    const rows = await this.prisma.course_materials.findMany({
      where,
      orderBy: [
        { display_order: 'asc' },
        { created_at: 'desc' },
        { id: 'asc' },
      ],
      skip,
      take,
    });
    return rows.map((row) => serializeMaterialRow(row));
  }

  // Raw rows for a set of courses, gated for non-staff (enrolled class +
  // published only, so a course_id alone can't leak non-enrolled classes).
  async listRawForCourses(params: {
    tenantId: string;
    userId: string | undefined;
    userRoles: AppRole[];
    courseIds: string[];
    staffCapabilityRoles?: readonly string[];
    paging?: MaterialPage;
  }) {
    const { tenantId, userId, userRoles, courseIds, staffCapabilityRoles } =
      params;
    const { skip, take } = params.paging ?? DEFAULT_MATERIAL_PAGE;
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
      orderBy: [{ course_id: 'asc' }, { display_order: 'asc' }, { id: 'asc' }],
      skip,
      take,
    });
    return rows.map((row) => serializeMaterialRow(row));
  }
}
