import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LMS_ASSIGNMENT_PENDING_OMIT } from '../assignments/assignment-pending-schema.helper';
import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { assertCallerCanMutateAssessment } from '../assessments/assessment-ownership';
import { countTeacherDiscussionForums } from './teacher-lms-forum-count.helper';
import type { TeacherCaller } from './teacher-caller';
import {
  parentClassScopeWhere,
  resolveTeacherCallerRoleRows,
} from './teacher-effective-assignment.helper';
import { scopeFromRoleRows } from '../common/organization-scope.helper';

@Injectable()
export class TeacherLmsService {
  constructor(private prisma: PrismaService) {}

  async getLMSStats(userId: string, tenantId: string) {
    const [
      assignments,
      pendingSubmissions,
      gradedSubmissions,
      materials,
      forumPosts,
    ] = await Promise.all([
      this.prisma.lms_assignments.count({
        where: { created_by: userId, tenant_id: tenantId },
      }),
      this.prisma.assignment_submissions.count({
        where: {
          tenant_id: tenantId,
          lms_assignments: { created_by: userId, tenant_id: tenantId },
          // Un-graded submissions awaiting grading. Students submit as
          // 'submitted' (or 'late'); grading moves them to 'graded'/'returned'.
          // There is no 'pending' status, so the old filter always counted 0.
          status: { in: ['submitted', 'late'] },
        },
      }),
      this.prisma.assignment_submissions.count({
        where: {
          tenant_id: tenantId,
          lms_assignments: { created_by: userId, tenant_id: tenantId },
          status: { in: ['graded', 'returned'] },
        },
      }),
      this.prisma.course_materials.count({
        where: { uploaded_by: userId, tenant_id: tenantId },
      }),
      countTeacherDiscussionForums(this.prisma, userId, tenantId),
    ]);
    return {
      assignments,
      pendingSubmissions,
      gradedSubmissions,
      forumPosts,
      materials,
    };
  }

  async getTeacherAssignments(userId: string, tenantId: string) {
    return this.prisma.lms_assignments.findMany({
      where: { created_by: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
      },
      take: 100,
      omit: LMS_ASSIGNMENT_PENDING_OMIT,
    });
  }

  getTeacherMaterials(_userId: string): unknown[] {
    return [];
  }

  async getRecentAssignments(userId: string, tenantId: string, limit = 5) {
    return this.prisma.lms_assignments.findMany({
      where: { created_by: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: Math.min(100, Math.max(1, Math.trunc(limit) || 5)),
      omit: LMS_ASSIGNMENT_PENDING_OMIT,
    });
  }

  async getRecentSubmissions(userId: string, tenantId: string, limit = 10) {
    return this.prisma.assignment_submissions.findMany({
      where: { lms_assignments: { created_by: userId, tenant_id: tenantId } },
      orderBy: { submitted_at: 'desc' },
      take: Math.min(100, Math.max(1, Math.trunc(limit) || 10)),
      include: {
        lms_assignments: { select: { title: true } },
        // SECURITY: clamp the OUTER students row to identity fields. A bare
        // include leaks the FULL students row (national_id/date_of_birth/
        // guardian_*/special_needs/notes/address) on the submissions list.
        students: { select: STUDENT_IDENTITY_SELECT },
      },
    });
  }

  async getHomework(
    userId: string,
    tenantId: string,
    classId?: string,
    caller?: TeacherCaller,
  ) {
    const where: Prisma.lms_assignmentsWhereInput = {
      created_by: userId,
      tenant_id: tenantId,
    };
    {
      const effectiveCaller = caller ?? {
        userId,
        roles: ['teacher', 'admin'],
      };
      const scope = scopeFromRoleRows(
        await resolveTeacherCallerRoleRows(
          this.prisma,
          tenantId,
          effectiveCaller,
        ),
      );
      where.classes = parentClassScopeWhere(scope);
    }
    if (classId) where.class_id = classId;
    return this.prisma.lms_assignments.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
      omit: LMS_ASSIGNMENT_PENDING_OMIT,
    });
  }

  async createHomework(data: {
    title: string;
    description?: string;
    class_id: string;
    subject_id: string;
    due_date?: string;
    created_by: string;
    tenant_id: string;
    roles?: string[];
    caller?: TeacherCaller;
  }) {
    // R12-04 sibling: class_id/subject_id are client-supplied FKs. The DB role
    // bypasses RLS, so an unchecked FK only needs to exist in SOME tenant — a
    // tenant-A teacher could otherwise attach the homework to tenant B's class
    // or subject, later leaking that tenant's data via the assignment's include
    // joins. Validate both belong to the caller tenant (404 on miss) first.
    const [cls, subj] = await Promise.all([
      this.prisma.classes.findFirst({
        where: { id: data.class_id, tenant_id: data.tenant_id },
        select: { id: true },
      }),
      this.prisma.subjects.findFirst({
        where: { id: data.subject_id, tenant_id: data.tenant_id },
        select: { id: true },
      }),
    ]);
    if (!cls) throw new NotFoundException('Class not found');
    if (!subj) throw new NotFoundException('Subject not found');
    await assertCallerCanMutateAssessment(
      this.prisma,
      { class_section_id: data.class_id, subject_id: data.subject_id },
      data.tenant_id,
      data.caller ?? { userId: data.created_by, roles: data.roles },
    );

    return this.prisma.lms_assignments.create({
      data: {
        title: data.title,
        description: data.description ?? '',
        class_id: data.class_id,
        subject_id: data.subject_id,
        due_date: data.due_date ? new Date(data.due_date) : null,
        created_by: data.created_by,
        tenant_id: data.tenant_id,
      },
      omit: LMS_ASSIGNMENT_PENDING_OMIT,
    });
  }
}
