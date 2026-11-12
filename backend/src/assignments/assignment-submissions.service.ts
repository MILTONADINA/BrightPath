import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SaveDraftDto } from './dto/save-draft.dto';
import { assertCanGradeAssignment } from './assignment-grade-authz';
import {
  submitStudentAssignment,
  saveStudentAssignmentDraft,
} from './assignment-submit.helper';
import { listCompleteAssignmentSubmissions } from './assignment-submission-list.helper';
import { LmsAssignmentAttemptService } from './journey/lms-assignment-attempt.service';
import { LmsAssignmentResultService } from './journey/lms-assignment-result.service';
import {
  LmsAssignmentJourneyLegacyGradeDto,
  LmsAssignmentJourneyLegacyReturnDto,
  LmsAssignmentJourneyLegacySubmitDto,
} from './journey/legacy/lms-assignment-legacy.dto';
import {
  recordLegacyGrade,
  recordLegacyReturn,
} from './journey/legacy/lms-assignment-legacy-result.helper';

/**
 * AssignmentSubmissionsService — legacy submission routes after the Feature 64 cutover.
 * Submit delegates to the one LmsAssignmentAttemptService (FR-006); grade and return create a
 * superseding result version through LmsAssignmentResultService (FR-009) and dual-write the
 * legacy columns. Reads stay on assignment_submissions until read cutover; ownership is
 * enforced in-code because the Prisma role bypasses RLS.
 */
@Injectable()
export class AssignmentSubmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly attempts: LmsAssignmentAttemptService,
    private readonly results: LmsAssignmentResultService,
  ) {}

  /** Student submits their own work: one version-bound attempt via the journey service. */
  async create(
    assignmentId: string,
    tenantId: string,
    dto: LmsAssignmentJourneyLegacySubmitDto,
    userId?: string,
    idempotencyHeader?: string,
  ) {
    return submitStudentAssignment(this.prisma, this.attempts, {
      assignmentId,
      tenantId,
      dto,
      userId,
      idempotencyHeader,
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

  /** FR-009: a new superseding result version (never an in-place overwrite). */
  async grade(
    submissionId: string,
    tenantId: string,
    dto: LmsAssignmentJourneyLegacyGradeDto,
    userId: string,
  ) {
    return recordLegacyGrade(this.prisma, this.results, {
      tenantId,
      actorId: userId,
      submissionId,
      dto,
    });
  }

  /** FR-009: RETURN is a new version carrying the base score; the review rule gates it. */
  async returnToStudent(
    submissionId: string,
    tenantId: string,
    dto: LmsAssignmentJourneyLegacyReturnDto,
    userId: string,
  ) {
    return recordLegacyReturn(this.prisma, this.results, {
      tenantId,
      actorId: userId,
      submissionId,
      dto,
    });
  }

  /** The calling student's OWN submission for one assignment (detail reload); scoped to the JWT student via profile_id so the URL :studentId can never leak a peer's row. Null when none yet. */
  async getStudentSubmission(
    assignmentId: string,
    tenantId: string,
    userId?: string,
  ) {
    if (!userId) return null;
    return this.prisma.assignment_submissions.findFirst({
      where: {
        assignment_id: assignmentId,
        tenant_id: tenantId,
        students: { profile_id: userId, deleted_at: null },
      },
    });
  }
}
