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

/**
 * LmsSubmissionsService — the student-facing "submit my work" path for an LMS
 * assignment. Tenant and student are ALWAYS resolved from the JWT subject; the
 * assignment is re-asserted in-tenant before writing. assignment_submissions
 * has a unique (assignment_id, student_id), so a re-submit updates the existing
 * row rather than duplicating it. The table does not soft-delete.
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
    const assignment = await this.prisma.lms_assignments.findFirst({
      where: { id: assignmentId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }

    const now = new Date();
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

    const row = existing
      ? await this.prisma.assignment_submissions.update({
          where: { id: existing.id },
          data: {
            submission_text: dto.submission_text ?? null,
            file_urls: fileUrls,
            status: 'submitted',
            submitted_at: now,
            updated_at: now,
          },
        })
      : await this.prisma.assignment_submissions.create({
          data: {
            tenant_id: tenantId,
            assignment_id: assignmentId,
            student_id: student.id,
            submission_text: dto.submission_text ?? null,
            file_urls: fileUrls,
            status: 'submitted',
            submitted_at: now,
          },
        });
    return mapSubmission(row);
  }
}
