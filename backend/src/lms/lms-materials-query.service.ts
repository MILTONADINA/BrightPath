import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';

// Raw column names mirroring the portal's CourseMaterialWithDetails (the old
// shape renamed material_type→type / display_order→order + dropped file_size).
export interface CourseMaterialWithDetails {
  id: string;
  tenant_id: string;
  organization_id: string;
  course_id: string | null;
  subject_id: string | null;
  class_id: string | null;
  material_type: string;
  title: string;
  description: string | null;
  file_url: string | null;
  external_url: string | null;
  file_size_bytes: number | null;
  duration_seconds: number | null;
  uploaded_by: string;
  visibility: string;
  display_order: number | null;
  created_at: Date;
  updated_at: Date;
  courses?: { name: string; code: string } | null;
}

const STAFF_ROLES: ReadonlySet<AppRole> = new Set<AppRole>([
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.HOD,
  UserRole.PRINCIPAL,
]);

const STUDENT_VISIBLE = ['students_only', 'public'] as const;

@Injectable()
export class LmsMaterialsQueryService {
  constructor(private readonly prisma: PrismaService) {}

  // Staff get the full tenant view; students/parents only get published
  // material for classes they're enrolled in. Optional classId filters both.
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
      include: {
        courses: { select: { course_name: true, course_code: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });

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

  // Raw rows for one class, gated for non-staff (enrolled + published only).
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

  // Raw rows for a set of courses, gated for non-staff (enrolled class +
  // published only, so a course_id alone can't leak non-enrolled classes).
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

  // Resolve the classes.id set a user is enrolled in (profile_id →
  // student_enrollments → class_sections.class_id), tenant-scoped.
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
