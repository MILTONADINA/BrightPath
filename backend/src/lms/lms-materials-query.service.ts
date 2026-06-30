import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';

export interface CourseMaterialWithDetails {
  id: string;
  title: string;
  type: string;
  file_url: string | null;
  description: string | null;
  course_id: string | null;
  unit_id: string | null;
  visibility: string;
  order: number;
  created_at: Date;
  updated_at: Date;
  course?: { id: string; name: string; code: string };
  unit?: { id: string; name: string };
}

/** Roles that may see unpublished/private drafts and the whole-tenant view. */
const STAFF_ROLES: ReadonlySet<AppRole> = new Set<AppRole>([
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.HOD,
  UserRole.PRINCIPAL,
]);

/** Visibility values a student/parent is allowed to receive (never 'private'). */
const STUDENT_VISIBLE = ['students_only', 'public'] as const;

@Injectable()
export class LmsMaterialsQueryService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List course materials with detail. Staff get the full tenant view;
   * students/parents only receive published material (visibility in
   * 'students_only'|'public', never 'private' drafts) and only for the
   * classes they are actually enrolled in. An optional `classId` filters
   * the result for either view.
   */
  async listDetailed(params: {
    tenantId: string;
    userId: string | undefined;
    userRoles: AppRole[];
    classId?: string;
  }): Promise<CourseMaterialWithDetails[]> {
    const { tenantId, userId, userRoles, classId } = params;
    const isStaff = userRoles.some((r) => STAFF_ROLES.has(r));

    const where: Prisma.course_materialsWhereInput = { tenant_id: tenantId };
    let allowedClassIds: string[] | null = null;

    if (!isStaff) {
      allowedClassIds = await this.getEnrolledClassIds(userId, tenantId);
      if (allowedClassIds.length === 0) {
        return [];
      }
      where.visibility = { in: [...STUDENT_VISIBLE] };
      where.class_id = { in: allowedClassIds };
    }

    if (classId) {
      if (allowedClassIds && !allowedClassIds.includes(classId)) {
        // Student requested a class they are not enrolled in.
        return [];
      }
      where.class_id = classId;
    }

    const materials = await this.prisma.course_materials.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
    });

    return materials.map((material) => ({
      id: material.id,
      title: material.title,
      type: material.material_type || 'document',
      file_url: material.file_url,
      description: material.description,
      course_id: material.course_id,
      unit_id: null,
      visibility: material.visibility || 'public',
      order: material.display_order || 0,
      created_at: material.created_at,
      updated_at: material.updated_at,
      course: undefined,
      unit: undefined,
    }));
  }

  /**
   * Raw course_materials rows for a single class, gated for non-staff.
   * Staff see every row; a student only receives published material
   * (visibility 'students_only'|'public', never 'private') and only when the
   * requested class is one they are actually enrolled in (else []).
   */
  async listRawForClass(params: {
    tenantId: string;
    userId: string | undefined;
    userRoles: AppRole[];
    classId: string;
  }) {
    const { tenantId, userId, userRoles, classId } = params;
    const isStaff = userRoles.some((r) => STAFF_ROLES.has(r));
    const where: Prisma.course_materialsWhereInput = {
      tenant_id: tenantId,
      class_id: classId,
    };
    if (!isStaff) {
      const allowed = await this.getEnrolledClassIds(userId, tenantId);
      if (!allowed.includes(classId)) {
        return [];
      }
      where.visibility = { in: [...STUDENT_VISIBLE] };
    }
    return this.prisma.course_materials.findMany({
      where,
      orderBy: [{ display_order: 'asc' }, { created_at: 'desc' }],
      take: 500,
    });
  }

  /**
   * Raw course_materials rows for a set of courses, gated for non-staff.
   * A student only receives published material tied to a class they are
   * enrolled in (so a course_id alone can never leak non-enrolled classes
   * or private drafts).
   */
  async listRawForCourses(params: {
    tenantId: string;
    userId: string | undefined;
    userRoles: AppRole[];
    courseIds: string[];
  }) {
    const { tenantId, userId, userRoles, courseIds } = params;
    const isStaff = userRoles.some((r) => STAFF_ROLES.has(r));
    const where: Prisma.course_materialsWhereInput = {
      tenant_id: tenantId,
      course_id: { in: courseIds },
    };
    if (!isStaff) {
      const allowed = await this.getEnrolledClassIds(userId, tenantId);
      if (allowed.length === 0) {
        return [];
      }
      where.visibility = { in: [...STUDENT_VISIBLE] };
      where.class_id = { in: allowed };
    }
    return this.prisma.course_materials.findMany({
      where,
      orderBy: [{ course_id: 'asc' }, { display_order: 'asc' }],
      take: 500,
    });
  }

  /**
   * Resolve the set of `classes.id` a user is enrolled in, scoped to tenant.
   * Chain: students.profile_id -> student_enrollments -> class_sections.class_id.
   */
  private async getEnrolledClassIds(
    userId: string | undefined,
    tenantId: string,
  ): Promise<string[]> {
    if (!userId) {
      return [];
    }

    const student = await this.prisma.students.findFirst({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) {
      return [];
    }

    const enrollments = await this.prisma.student_enrollments.findMany({
      where: { student_id: student.id, tenant_id: tenantId, deleted_at: null },
      select: { class_sections: { select: { class_id: true } } },
      take: 500,
    });

    const classIds = new Set<string>();
    for (const e of enrollments) {
      const classId = e.class_sections?.class_id;
      if (classId) {
        classIds.add(classId);
      }
    }
    return [...classIds];
  }
}
