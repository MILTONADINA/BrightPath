import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { materialFileFields } from './material-evidence.helper';
import {
  DEFAULT_MATERIAL_PAGE,
  type MaterialPage,
} from './material-page.helper';
import type { AppRole } from '../auth/app-roles';
import { materialAccessWhereForCaller } from './lms-material-access.helper';
import {
  loadCompleteCourseMaterialIds,
  loadCompleteStudentProgress,
} from './lms-progress-complete-read.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { authorizeStudentTarget } from '../common/student-target-access.helper';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';
import { normalizeMaterialVisibility } from './lms-material-visibility';

/** Portal-facing CourseMaterial shape (BigInt→number, dates as ISO). */
export interface CourseMaterialView {
  id: string;
  tenant_id: string;
  organization_id: string;
  course_id: string | null;
  subject_id: string | null;
  class_id: string | null;
  title: string;
  description: string | null;
  material_type: string;
  /** Always null: the stored key never leaves the backend (INV-STORAGE-006). */
  file_url: null;
  has_file: boolean;
  external_url: string | null;
  file_size_bytes: number | null;
  duration_seconds: number | null;
  uploaded_by: string;
  visibility: string;
  display_order: number | null;
  created_at: string;
  updated_at: string;
}

/** Portal-facing LearningProgress shape. */
export interface LearningProgressView {
  id: string;
  student_id: string;
  material_id: string;
  completed: boolean;
  progress_percent: number;
  time_spent_seconds: number;
  last_accessed_at: string;
}

interface MaterialFilter {
  courseId?: string;
  subjectId?: string;
  classId?: string;
}

/**
 * LmsReadsService — tenant-scoped list reads for course materials and a
 * student's learning progress. Tenant is resolved from the JWT; students only
 * ever see published (students_only/public) materials.
 */
@Injectable()
export class LmsReadsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** List course materials for the caller's tenant, optionally filtered. */
  async listMaterials(
    userId: string,
    filter: MaterialFilter,
    roles: AppRole[],
    paging: MaterialPage = DEFAULT_MATERIAL_PAGE,
  ): Promise<CourseMaterialView[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const where: Prisma.course_materialsWhereInput = { tenant_id: tenantId };
    const access = await materialAccessWhereForCaller(
      this.prisma,
      userId,
      tenantId,
      roles,
    );
    if (access.length === 0) return [];
    where.AND = [{ OR: access }];
    if (filter.courseId) where.course_id = filter.courseId;
    if (filter.subjectId) where.subject_id = filter.subjectId;
    if (filter.classId) where.class_id = filter.classId;
    const rows = await this.prisma.course_materials.findMany({
      where,
      orderBy: [
        { display_order: 'asc' },
        { created_at: 'desc' },
        { id: 'asc' },
      ],
      skip: paging.skip,
      take: paging.take,
    });
    return rows.map((m) => ({
      id: m.id,
      tenant_id: m.tenant_id,
      organization_id: m.organization_id,
      course_id: m.course_id,
      subject_id: m.subject_id,
      class_id: m.class_id,
      title: m.title,
      description: m.description,
      material_type: m.material_type,
      // INV-STORAGE-006: whether a file exists, never the stored key.
      ...materialFileFields(m),
      file_size_bytes:
        m.file_size_bytes == null ? null : Number(m.file_size_bytes),
      duration_seconds: m.duration_seconds,
      uploaded_by: m.uploaded_by,
      visibility: normalizeMaterialVisibility(m.visibility),
      display_order: m.display_order,
      created_at: m.created_at.toISOString(),
      updated_at: m.updated_at.toISOString(),
    }));
  }

  /**
   * A student's material-progress rows. An optional courseId narrows to the
   * materials that belong to that course (material_progress has no course
   * column, so the course link is resolved via course_materials).
   */
  async studentProgress(
    userId: string,
    studentId: string,
    courseId?: string,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ): Promise<LearningProgressView[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const target = await authorizeStudentTarget(this.prisma, {
      tenantId,
      actorUserId: userId,
      studentId,
      authorizedRoleRows,
      staffCapabilities: LMS_MATERIAL_AUTHOR_ROLES,
    });
    const materialIds = await loadCompleteCourseMaterialIds(
      this.prisma,
      tenantId,
      courseId,
      target.organizationId,
    );
    if (materialIds.length === 0) return [];
    const complete = await loadCompleteStudentProgress(
      this.prisma,
      tenantId,
      target.id,
      materialIds,
    );
    return complete.map((p) => ({
      id: p.id,
      student_id: p.student_id,
      material_id: p.material_id,
      completed: p.completed,
      progress_percent:
        p.progress_percent == null ? 0 : Number(p.progress_percent),
      time_spent_seconds: p.time_spent_seconds,
      last_accessed_at: p.last_accessed_at
        ? p.last_accessed_at.toISOString()
        : p.updated_at.toISOString(),
    }));
  }
}
