import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  assertCanMutateAssessment,
  isPrivilegedAssessmentRole,
} from '../assessments/assessment-ownership';
import { assertAssessmentStatusEdge } from '../assessments/assessment-status-graph';
import { assessmentOrganizationScopeWhere } from '../assessments/assessment-read.helper';
import { SubmitAssessmentGradesDto } from './dto/submit-assessment-grades.dto';
import {
  assertAssessmentVersionCurrent,
  assertCohortComplete,
  assertGradeVersionCurrent,
  assertNoPendingCorrection,
  loadSubmissionSnapshot,
} from './grades-submission-checks.helper';

export interface SubmitCaller {
  userId: string;
  roles?: string[];
}

/**
 * Submits one assessment's grade draft to its configured next review state,
 * `submitted` (BP-GRADE-SUBMIT-001, FR-006, FR-008). The graph gives teacher
 * submit -> HOD verify -> exam-officer release; this step never sets verified or
 * released, so an omitted review stage never auto-approves.
 */
@Injectable()
export class GradesSubmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async submitAssessment(
    assessmentId: string,
    tenantId: string,
    dto: SubmitAssessmentGradesDto,
    caller: SubmitCaller,
  ) {
    // School predicate in the load itself (ADR-006): a sibling school's
    // assessment is not found, never refused by a second lookup.
    const organizationWhere = await assessmentOrganizationScopeWhere(
      this.prisma,
      tenantId,
      caller,
    );
    const assessment = await this.prisma.assessments.findFirst({
      where: {
        id: assessmentId,
        tenant_id: tenantId,
        deleted_at: null,
        ...organizationWhere,
      },
      select: {
        id: true,
        tenant_id: true,
        class_section_id: true,
        subject_id: true,
        term_id: true,
        status: true,
        updated_at: true,
      },
    });
    if (!assessment) {
      throw new NotFoundException(
        `Assessment with ID ${assessmentId} not found`,
      );
    }
    await assertCanMutateAssessment(
      this.prisma,
      assessment,
      tenantId,
      caller.userId,
      caller.roles,
    );
    const current = assessment.status ?? 'draft';
    assertAssessmentStatusEdge({
      current,
      target: 'submitted',
      privileged: isPrivilegedAssessmentRole(caller.roles),
    });
    // A replay after the first submit lands here: no second effect.
    if (current === 'submitted') {
      throw new ConflictException({
        code: 'GRADE.SUBMISSION_ALREADY_SUBMITTED',
        message: 'This assessment is already submitted for review.',
      });
    }
    assertAssessmentVersionCurrent(dto.base_version, assessment.updated_at);
    if (!assessment.class_section_id) {
      throw new UnprocessableEntityException({
        code: 'GRADE.COHORT_EMPTY',
        message:
          'This assessment is not linked to a class, so there is no cohort to submit.',
      });
    }

    const result = await this.prisma.$transaction(
      async (tx) => {
        const snapshot = await loadSubmissionSnapshot(tx, tenantId, assessment);
        assertGradeVersionCurrent(
          dto.grades_base_version,
          snapshot.latestGradeVersion,
        );
        assertCohortComplete(snapshot);
        assertNoPendingCorrection(snapshot);
        const now = new Date();
        // Compare-and-set on the reviewed assessment version and source status:
        // a concurrent edit or a second submit makes this count 0.
        const claimed = await tx.assessments.updateMany({
          where: {
            id: assessment.id,
            tenant_id: tenantId,
            updated_at: assessment.updated_at,
            status: assessment.status ?? null,
          },
          data: {
            status: 'submitted',
            workflow_status: 'submitted',
            is_published: false,
            updated_at: now,
          },
        });
        if (claimed.count === 0) {
          throw new ConflictException({
            code: 'GRADE.STALE_BASE_VERSION',
            message:
              'This assessment changed while it was being submitted. Nothing was submitted; reload and try again.',
            current_version: null,
          });
        }
        // The audit row commits or rolls back with the status change (INV-CONC-002):
        // a failed audit write fails the submit, never a submitted-but-unrecorded one.
        await this.audit.logAwait(
          {
            tenantId,
            userId: caller.userId,
            action: 'UPDATE',
            resourceType: 'Grade',
            resourceId: assessment.id,
            changes: {
              operation: 'submit',
              previousStatus: current,
              newStatus: 'submitted',
            },
          },
          { tx },
        );
        return { id: assessment.id, status: 'submitted', updated_at: now };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return result;
  }
}
