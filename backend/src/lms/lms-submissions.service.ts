import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitAssignmentDto } from './dto/submit-assignment.dto';
import { mapSubmission, type LmsSubmissionView } from './lms-assignment.helper';
import { assertLmsSubmitAllowed } from './lms-submit-policy.helper';

/**
 * LmsSubmissionsService — the student-facing "submit my work" path for an LMS
 * assignment. Tenant and student are ALWAYS resolved from the JWT subject; the
 * assignment is re-asserted in-tenant before writing. assignment_submissions
 * has a unique (assignment_id, student_id), so a re-submit updates the existing
 * row rather than duplicating it. The table does not soft-delete.
 *
 * The submit-time policy (published / enrolled-in-class / due-date + late
 * status) is delegated to assertLmsSubmitAllowed so this endpoint can never
 * drift from the sibling /assignments submit path — previously it re-asserted
 * ONLY tenancy, letting a student submit to a draft assignment or to another
 * class's assignment, and stamping past-due work 'submitted' so
 * late_penalty_percent was never applied.
 */
@Injectable()
export class LmsSubmissionsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Submit (or re-submit) the caller's own work for an assignment. */
  async submit(
    userId: string,
    assignmentId: string,
    dto: SubmitAssignmentDto,
  ): Promise<LmsSubmissionView> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) {
      throw new BadRequestException('User is not associated with a tenant');
    }
    const student = await this.prisma.students.findFirst({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException('No student record for the caller');
    }
    const now = new Date();
    // Published + enrolled-in-class + due-date/late gates (404/400/403/400).
    const { status } = await assertLmsSubmitAllowed(this.prisma, {
      assignmentId,
      tenantId,
      studentId: student.id,
      now,
    });

    const fileUrls = (dto.file_urls ?? []) as Prisma.InputJsonValue;
    const existing = await this.prisma.assignment_submissions.findFirst({
      where: {
        tenant_id: tenantId,
        assignment_id: assignmentId,
        student_id: student.id,
      },
      select: { id: true, status: true },
    });

    // Grade-immutability: a graded submission must NOT be re-submitted — doing so
    // reverted it to 'submitted' with new content while the stale score/graded_by
    // persisted (edit-after-grade). Mirrors assignment-submit.helper loadEditableStatus.
    if (existing?.status === 'graded') {
      throw new ConflictException(
        'This submission has already been graded and can no longer be edited',
      );
    }

    // A 'returned' row is going back for re-grading — drop the stale grade with
    // it, exactly as the sibling submitStudentAssignment path does. Without this
    // the old score/feedback/graded_by survived alongside brand-new work.
    const clearGrade =
      existing?.status === 'returned'
        ? { score: null, feedback: null, graded_by: null, graded_at: null }
        : {};
    const data = {
      submission_text: dto.submission_text ?? null,
      file_urls: fileUrls,
      // 'late' past due_date (when late work is allowed) so downstream grading
      // can apply lms_assignments.late_penalty_percent.
      status,
      submitted_at: now,
      updated_at: now,
      ...clearGrade,
    };
    const row = existing
      ? await this.prisma.assignment_submissions.update({
          where: { id: existing.id },
          data,
        })
      : await this.prisma.assignment_submissions.create({
          data: {
            tenant_id: tenantId,
            assignment_id: assignmentId,
            student_id: student.id,
            ...data,
          },
        });
    return mapSubmission(row);
  }
}
