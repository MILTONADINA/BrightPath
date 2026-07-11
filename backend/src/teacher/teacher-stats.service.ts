import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Assignment statistics for a single teacher, keyed by a public path param.
 *
 * The portal supplies `:teacherId` from the authenticated user's id
 * (auth/profile id). It may also legitimately be a `staff.id` or
 * `staff.profile_id`. We resolve all three forms to the underlying
 * `lms_assignments.created_by` user id, then aggregate submission counts.
 */
export interface TeacherAssignmentStats {
  total: number;
  graded: number;
  pending: number;
  submitted: number;
  overdue: number;
}

@Injectable()
export class TeacherStatsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Resolve the auth/user id that owns assignments for a given path param.
   * `teacherId` may be a staff.id, staff.user_id, or staff.profile_id. If a
   * matching staff row exists we use its `user_id`; otherwise the param is
   * assumed to already be a user id.
   */
  private async resolveTeacherUserId(
    teacherId: string,
    tenantId: string,
  ): Promise<string> {
    const staff = await this.prisma.staff.findFirst({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        OR: [
          { id: teacherId },
          { user_id: teacherId },
          { profile_id: teacherId },
        ],
      },
      select: { user_id: true },
    });
    return staff?.user_id ?? teacherId;
  }

  async getAssignmentStats(
    teacherId: string,
    tenantId: string,
  ): Promise<TeacherAssignmentStats> {
    if (!tenantId) {
      return { total: 0, graded: 0, pending: 0, submitted: 0, overdue: 0 };
    }
    const userId = await this.resolveTeacherUserId(teacherId, tenantId);
    const assignmentFilter = {
      lms_assignments: { is: { created_by: userId, tenant_id: tenantId } },
    };

    const [total, graded, pending, submitted, overdue] = await Promise.all([
      this.prisma.lms_assignments.count({
        where: { created_by: userId, tenant_id: tenantId },
      }),
      this.prisma.assignment_submissions.count({
        where: { ...assignmentFilter, status: 'graded' },
      }),
      this.prisma.assignment_submissions.count({
        where: { ...assignmentFilter, status: { in: ['submitted', 'late'] } },
      }),
      this.prisma.assignment_submissions.count({
        where: {
          ...assignmentFilter,
          status: { in: ['submitted', 'graded'] },
        },
      }),
      this.prisma.assignment_submissions.count({
        where: {
          ...assignmentFilter,
          status: { notIn: ['graded', 'submitted'] },
          lms_assignments: {
            is: {
              created_by: userId,
              tenant_id: tenantId,
              due_date: { lt: new Date() },
            },
          },
        },
      }),
    ]);

    return { total, graded, pending, submitted, overdue };
  }
}
