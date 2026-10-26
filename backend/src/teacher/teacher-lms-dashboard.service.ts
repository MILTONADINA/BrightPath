import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { materialFileFields } from '../lms/material-evidence.helper';
import {
  DEFAULT_MATERIAL_PAGE,
  type MaterialPage,
} from '../lms/material-page.helper';
import { countTeacherDiscussionForums } from './teacher-lms-forum-count.helper';

export interface LmsDashboardStats {
  assignments: number;
  pending_submissions: number;
  forum_posts: number;
  materials: number;
}

export interface LmsRecentAssignment {
  id: string;
  title: string;
  due_date?: string;
  submission_count: number;
}

export interface TeacherMaterialWithCourse {
  id: string;
  title: string;
  description?: string;
  /** Always null: the stored key never leaves the backend (INV-STORAGE-006). */
  file_url: null;
  has_file: boolean;
  external_url: string | null;
  file_type?: string;
  created_at?: string;
  subjects?: { name: string };
  course_id?: string;
  course_name?: string;
}

const clampLimit = (limit?: number): number =>
  Math.min(100, Math.max(1, Math.trunc(limit ?? 5) || 5));

/**
 * Teacher LMS dashboard surfaces: the summary counters, the teacher's recent
 * assignments (with submission tallies) and their uploaded course materials
 * joined to course info. All tenant-scoped from the JWT; no client-supplied ids.
 */
@Injectable()
export class TeacherLmsDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** LMS dashboard counters (snake_case shape the portal widget binds). */
  async dashboardStats(userId: string): Promise<LmsDashboardStats> {
    const empty: LmsDashboardStats = {
      assignments: 0,
      pending_submissions: 0,
      forum_posts: 0,
      materials: 0,
    };
    const tenantId = await this.tenant(userId);
    if (!tenantId) return empty;
    const [assignments, pendingSubmissions, materials, forumPosts] =
      await Promise.all([
        this.prisma.lms_assignments.count({
          where: { created_by: userId, tenant_id: tenantId },
        }),
        this.prisma.assignment_submissions.count({
          where: {
            tenant_id: tenantId,
            lms_assignments: { created_by: userId, tenant_id: tenantId },
            // No 'pending' status exists (draft|submitted|late|graded|returned);
            // the grading backlog is the turned-in-but-ungraded rows.
            status: { in: ['submitted', 'late'] },
          },
        }),
        this.prisma.course_materials.count({
          where: { uploaded_by: userId, tenant_id: tenantId },
        }),
        countTeacherDiscussionForums(this.prisma, userId, tenantId),
      ]);
    return {
      assignments,
      pending_submissions: pendingSubmissions,
      forum_posts: forumPosts,
      materials,
    };
  }

  /** The teacher's most recent assignments with a submission count each. */
  async recentAssignments(
    userId: string,
    limit?: number,
  ): Promise<LmsRecentAssignment[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.lms_assignments.findMany({
      where: { created_by: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: clampLimit(limit),
      select: {
        id: true,
        title: true,
        due_date: true,
        _count: { select: { assignment_submissions: true } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      due_date: r.due_date?.toISOString(),
      submission_count: r._count.assignment_submissions,
    }));
  }

  /** Course materials the teacher uploaded, joined to course + subject names. */
  async materialsWithCourses(
    userId: string,
    paging: MaterialPage = DEFAULT_MATERIAL_PAGE,
  ): Promise<TeacherMaterialWithCourse[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.course_materials.findMany({
      where: { uploaded_by: userId, tenant_id: tenantId },
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
      skip: paging.skip,
      take: paging.take,
      select: {
        id: true,
        title: true,
        description: true,
        file_url: true,
        external_url: true,
        material_type: true,
        created_at: true,
        course_id: true,
        subjects: { select: { name: true } },
        courses: { select: { course_name: true } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description ?? undefined,
      ...materialFileFields(r),
      // No file_type column; material_type (video|document|link…) is the analog.
      file_type: r.material_type,
      created_at: r.created_at?.toISOString(),
      subjects: r.subjects ? { name: r.subjects.name } : undefined,
      course_id: r.course_id ?? undefined,
      course_name: r.courses?.course_name ?? undefined,
    }));
  }
}
