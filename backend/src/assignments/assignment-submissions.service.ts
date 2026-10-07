import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FilesStorageService } from '../files/files-storage.service';
import { withSubmissionEvidence } from './assignment-evidence.helper';
import { GradeSubmissionDto } from './dto/grade-submission.dto';
import { ReturnSubmissionDto } from './dto/return-submission.dto';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { SaveDraftDto } from './dto/save-draft.dto';
import { assertCanGradeAssignment } from './assignment-grade-authz';
import {
  submitStudentAssignment,
  saveStudentAssignmentDraft,
} from './assignment-submit.helper';
import { updateGradingState } from './assignment-grading-write.helper';
import { listCompleteAssignmentSubmissions } from './assignment-submission-list.helper';

/** AssignmentSubmissionsService — grading + a student's own-submission read; ownership enforced in-code because the Prisma role bypasses RLS (assignment-grade-authz / profile_id). */
@Injectable()
export class AssignmentSubmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesStorageService,
  ) {}

  /** Load the submission (tenant-scoped via its assignment) + assert grade authz. */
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

  /** Student submits their own work — delegates to submitStudentAssignment. */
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

  /** Student saves a 'draft' — delegates to saveStudentAssignmentDraft. */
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

  /** List submissions for an assignment (grading view); maps to UI shape (student_name, numeric score, max_score). */
  async listForAssignment(
    assignmentId: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    const assignment = await this.prisma.lms_assignments.findFirst({
      where: { id: assignmentId, tenant_id: tenantId },
      select: {
        created_by: true,
        class_id: true,
        subject_id: true,
        max_score: true,
      },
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
    return listCompleteAssignmentSubmissions(
      this.prisma,
      assignmentId,
      tenantId,
      assignment.max_score,
    );
  }

  async grade(
    submissionId: string,
    tenantId: string,
    dto: GradeSubmissionDto,
    userId?: string,
    roles?: string[],
  ) {
    const { submission, assignment } = await this.loadAndAuthorize(
      submissionId,
      tenantId,
      userId,
      roles,
    );
    const maxScore =
      assignment.max_score != null ? Number(assignment.max_score) : null;
    if (maxScore != null && dto.score > maxScore) {
      throw new BadRequestException(
        `Score cannot exceed the assignment total of ${maxScore}`,
      );
    }
    return updateGradingState(this.prisma, submission, {
      score: new Prisma.Decimal(dto.score),
      feedback: dto.feedback ?? null,
      status: dto.return_to_student ? 'returned' : 'graded',
      graded_by: userId ?? null,
      graded_at: new Date(),
      ...(dto.grade !== undefined ? { letter_grade: dto.grade } : {}),
    });
  }

  async returnToStudent(
    submissionId: string,
    tenantId: string,
    dto: ReturnSubmissionDto,
    userId?: string,
    roles?: string[],
  ) {
    const { submission } = await this.loadAndAuthorize(
      submissionId,
      tenantId,
      userId,
      roles,
    );
    return updateGradingState(this.prisma, submission, {
      status: 'returned',
      graded_by: userId ?? null,
      graded_at: new Date(),
      ...(dto.feedback !== undefined ? { feedback: dto.feedback } : {}),
    });
  }

  /** The calling student's OWN submission for one assignment (detail reload); scoped to the JWT student via profile_id so the URL :studentId can never leak a peer's row. Null when none yet. */
  async getStudentSubmission(
    assignmentId: string,
    tenantId: string,
    userId?: string,
  ) {
    if (!userId) return null;
    const row = await this.prisma.assignment_submissions.findFirst({
      where: {
        assignment_id: assignmentId,
        tenant_id: tenantId,
        students: { profile_id: userId, deleted_at: null },
      },
    });
    if (!row) return null;
    // INV-STORAGE-006: the caller's own attachments as path-free views.
    const sign = this.files.getSignedDownloadUrl.bind(this.files);
    return withSubmissionEvidence(this.prisma, sign, tenantId, row);
  }
}
