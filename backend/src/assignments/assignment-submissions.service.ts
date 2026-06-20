import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GradeSubmissionDto } from './dto/grade-submission.dto';
import { ReturnSubmissionDto } from './dto/return-submission.dto';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { SaveDraftDto } from './dto/save-draft.dto';
import { assertCanGradeAssignment } from './assignment-grade-authz';
import {
  submitStudentAssignment,
  saveStudentAssignmentDraft,
} from './assignment-submit.helper';

/**
 * AssignmentSubmissionsService — teacher/HOD/admin grading of student work.
 *
 * The Prisma DB role bypasses RLS, so every read tenant-scopes the submission
 * via its parent assignment, and a non-privileged caller must additionally own
 * the assignment (created_by) or teach its (class, subject) pair — enforced by
 * the shared assignment-grade-authz helper (also used by RubricsScoringService
 * so the two grading paths can never drift). tenant_id always comes from the JWT.
 */
@Injectable()
export class AssignmentSubmissionsService {
  constructor(private readonly prisma: PrismaService) {}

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

    await assertCanGradeAssignment(this.prisma, {
      tenantId,
      assignment,
      userId,
      roles,
    });

    return { submission, assignment };
  }

  /**
   * Student submits (or re-submits) their own work. Delegates to
   * submitStudentAssignment (extracted to keep this service under its line
   * limit): JWT-derived tenant + student, published+enrollment checks, late
   * flagging, and an idempotent upsert on (assignment_id, student_id).
   */
  async create(
    assignmentId: string,
    tenantId: string,
    dto: CreateSubmissionDto,
    userId?: string,
  ) {
    return submitStudentAssignment(this.prisma, {
      assignmentId,
      tenantId,
      dto,
      userId,
    });
  }

  /**
   * Student saves an in-progress draft (status 'draft'). Delegates to
   * saveStudentAssignmentDraft: same JWT-derived student + tenant +
   * published/enrollment checks as submit, but no due-date gate and an
   * idempotent upsert on (assignment_id, student_id) — submit still owns the
   * flip to 'submitted'.
   */
  async saveDraft(
    assignmentId: string,
    tenantId: string,
    dto: SaveDraftDto,
    userId?: string,
  ) {
    return saveStudentAssignmentDraft(this.prisma, {
      assignmentId,
      tenantId,
      dto,
      userId,
    });
  }

  /**
   * List every submission for an assignment (teacher grading view). The parent
   * assignment is loaded tenant-scoped and the caller must be able to grade it
   * (own/teach; privileged roles bypass) — the same authz as a single grade so
   * the RLS-bypassing Prisma role can never expose another teacher's roster.
   */
  async listForAssignment(
    assignmentId: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    const assignment = await this.prisma.lms_assignments.findFirst({
      where: { id: assignmentId, tenant_id: tenantId },
      select: { created_by: true, class_id: true, subject_id: true },
    });
    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }

    await assertCanGradeAssignment(this.prisma, {
      tenantId,
      assignment,
      userId,
      roles,
    });

    return this.prisma.assignment_submissions.findMany({
      where: { assignment_id: assignmentId, tenant_id: tenantId },
      orderBy: { created_at: 'asc' },
      take: 1000,
    });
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
