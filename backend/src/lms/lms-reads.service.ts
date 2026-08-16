import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AppRole } from '../auth/app-roles';
import {
  hasTenantMaterialAccess,
  materialAudienceWhere,
  resolveMaterialAudienceForCaller,
  STUDENT_MATERIAL_VISIBILITY,
} from './lms-material-access.helper';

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
  file_url: string | null;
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
  ): Promise<CourseMaterialView[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const where: Prisma.course_materialsWhereInput = { tenant_id: tenantId };
    if (filter.courseId) where.course_id = filter.courseId;
    if (filter.subjectId) where.subject_id = filter.subjectId;
    if (hasTenantMaterialAccess(roles)) {
      if (filter.classId) where.class_id = filter.classId;
    } else {
      const audience = await resolveMaterialAudienceForCaller(
        this.prisma,
        userId,
        tenantId,
        roles,
      );
      const allowed = audience ? materialAudienceWhere(audience) : [];
      if (!audience || allowed.length === 0) return [];
      if (filter.classId && !audience.classIds.includes(filter.classId))
        return [];
      where.visibility = { in: [...STUDENT_MATERIAL_VISIBILITY] };
      where.OR = allowed;
      if (filter.classId) where.class_id = filter.classId;
    }
    const rows = await this.prisma.course_materials.findMany({
      where,
      orderBy: [{ display_order: 'asc' }, { created_at: 'desc' }],
      take: 1000,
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
      file_url: m.file_url,
      external_url: m.external_url,
      file_size_bytes:
        m.file_size_bytes == null ? null : Number(m.file_size_bytes),
      duration_seconds: m.duration_seconds,
      uploaded_by: m.uploaded_by,
      visibility: m.visibility ?? 'students_only',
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
  ): Promise<LearningProgressView[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    let materialIds: string[] | undefined;
    if (courseId) {
      const materials = await this.prisma.course_materials.findMany({
        where: { tenant_id: tenantId, course_id: courseId },
        select: { id: true },
        take: 1000,
      });
      materialIds = materials.map((m) => m.id);
      if (materialIds.length === 0) return [];
    }
    const rows = await this.prisma.material_progress.findMany({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        ...(materialIds ? { material_id: { in: materialIds } } : {}),
      },
      orderBy: { last_accessed_at: 'desc' },
      take: 1000,
    });
    return rows.map((p) => ({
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
