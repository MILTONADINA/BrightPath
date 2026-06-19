import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GradeSubmissionDto } from './dto/grade-submission.dto';
import { ReturnSubmissionDto } from './dto/return-submission.dto';

// Roles that may grade/return ANY submission in the tenant. A plain teacher is
// bound to the assignments they created OR the class+subject they teach.
const PRIVILEGED_GRADER_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'owner',
  'org_admin',
  'platform_admin',
  'hod',
  'hod_tvet',
  'exam_officer',
];

/**
 * AssignmentSubmissionsService — teacher/HOD/admin grading of student work.
 *
 * The Prisma DB role bypasses RLS, so every read tenant-scopes the submission
 * via its parent assignment, and a non-privileged caller must additionally own
 * the assignment (created_by) or teach its (class, subject) pair — mirroring the
 * R83 assessment-ownership precedent. tenant_id always comes from the JWT.
 */
@Injectable()
export class AssignmentSubmissionsService {
  constructor(private readonly prisma: PrismaService) {}

  private isPrivileged(roles?: string[]): boolean {
    return (roles ?? []).some((r) => PRIVILEGED_GRADER_ROLES.includes(r));
  }

  /**
   * Load the submission (tenant-scoped via its assignment) and assert the caller
   * may grade it. Returns the submission + assignment for downstream use.
   */
  private async loadAndAuthorize(
    submissionId: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    const submission = await this.prisma.assignment_submissions.findFirst({
      where: { id: submissionId, tenant_id: tenantId },
      include: {
        lms_assignments: {
          select: {
            created_by: true,
            class_id: true,
            subject_id: true,
            max_score: true,
          },
        },
      },
    });
    if (!submission?.lms_assignments) {
      throw new NotFoundException('Submission not found');
    }
    const assignment = submission.lms_assignments;

    if (userId && !this.isPrivileged(roles)) {
      const ownsAssignment = assignment.created_by === userId;
      let teaches = false;
      if (!ownsAssignment && assignment.class_id && assignment.subject_id) {
        // lms_assignments.class_id -> classes.id (the parent class), while
        // class_subjects binds a TEACHER to a (class_section, subject). Resolve
        // the teaching assignment via any section of this class + the subject.
        const assigned = await this.prisma.class_subjects.findFirst({
          where: {
            tenant_id: tenantId,
            subject_id: assignment.subject_id,
            teacher_id: userId,
            class_sections: { class_id: assignment.class_id },
          },
          select: { id: true },
        });
        teaches = !!assigned;
      }
      if (!ownsAssignment && !teaches) {
        throw new ForbiddenException(
          'You can only grade submissions for assignments you own or teach',
        );
      }
    }

    return { submission, assignment };
  }

  async grade(
    submissionId: string,
    tenantId: string,
    dto: GradeSubmissionDto,
    userId?: string,
    roles?: string[],
  ) {
    const { assignment } = await this.loadAndAuthorize(
      submissionId,
      tenantId,
      userId,
      roles,
    );

    // Upper bound the score by the assignment total when the column is set.
    const maxScore =
      assignment.max_score != null ? Number(assignment.max_score) : null;
    if (maxScore != null && dto.score > maxScore) {
      throw new BadRequestException(
        `Score cannot exceed the assignment total of ${maxScore}`,
      );
    }

    return this.prisma.assignment_submissions.update({
      where: { id: submissionId },
      data: {
        score: new Prisma.Decimal(dto.score),
        feedback: dto.feedback ?? null,
        status: dto.return_to_student ? 'returned' : 'graded',
        graded_by: userId ?? null,
        graded_at: new Date(),
      },
    });
  }

  async returnToStudent(
    submissionId: string,
    tenantId: string,
    dto: ReturnSubmissionDto,
    userId?: string,
    roles?: string[],
  ) {
    await this.loadAndAuthorize(submissionId, tenantId, userId, roles);

    return this.prisma.assignment_submissions.update({
      where: { id: submissionId },
      data: {
        status: 'returned',
        graded_by: userId ?? null,
        graded_at: new Date(),
        ...(dto.feedback !== undefined ? { feedback: dto.feedback } : {}),
      },
    });
  }
}
