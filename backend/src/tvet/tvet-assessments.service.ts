import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { toDateOnly } from '../counseling/counseling.helpers';
// prettier-ignore
import { findDuplicateCompetencyAssessment, COMPETENCY_ASSESSMENT_INCLUDE, queryCompetencyProgressCounts } from './tvet-assessments.helpers';
// prettier-ignore
import { assertCallerCanMutateCompetencyAssessment, CompetencyAssessmentCaller } from './tvet-assessment-ownership';
import {
  assertCompetencyAssessmentTarget,
  assertInstructorAssignedToUnit,
} from './tvet-instructor-scope.helper';
import { loadCompleteCompetencyProgressUnits } from './tvet-competency-progress.helper';
import { unitCertificationClaim } from './tvet-certification-claim.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { UserRole } from '../auth/roles.decorator';
import {
  CompetencyAssessmentFilters,
  assertCompetencyProgressTarget,
  findCompetencyAssessmentTargetForCaller,
  findCompetencyAssessmentsForCaller,
} from './tvet-assessment-read-helper';
import {
  MISSING_TVET_ACTOR,
  TVET_ASSESSMENT_WRITE_ROLES,
} from './tvet-organization-scope.helper';

@Injectable()
export class TvetAssessmentsService {
  constructor(private prisma: PrismaService) {}
  async createCompetencyAssessment(
    data: Prisma.competency_assessmentsUncheckedCreateInput,
    caller?: CompetencyAssessmentCaller,
  ) {
    await assertCompetencyAssessmentTarget(this.prisma, data, caller);
    const overallResult =
      data.theory_result === 'competent' &&
      data.practical_result === 'competent'
        ? 'competent'
        : 'not_yet_competent';
    return withNaturalKeyLock(
      this.prisma,
      'competency-assessment',
      [
        data.tenant_id,
        data.student_id,
        data.unit_id,
        data.enrollment_id,
        data.assessment_date,
        data.attempt_number ?? 1,
      ],
      async (tx) => {
        const dup = await findDuplicateCompetencyAssessment(tx, data);
        if (dup) return dup;
        return tx.competency_assessments.create({
          data: {
            ...data,
            ...(typeof data.assessment_date === 'string' && {
              assessment_date: toDateOnly(data.assessment_date),
            }),
            overall_result: overallResult,
          },
          include: COMPETENCY_ASSESSMENT_INCLUDE,
        });
      },
    );
  }

  async findCompetencyAssessments(
    tenantId: string,
    filters?: CompetencyAssessmentFilters,
    caller?: CompetencyAssessmentCaller,
  ) {
    return findCompetencyAssessmentsForCaller(
      this.prisma,
      tenantId,
      filters,
      caller,
    );
  }

  async updateCompetencyAssessment(
    id: string,
    data: Prisma.competency_assessmentsUncheckedUpdateInput,
    tenantId: string,
    caller?: CompetencyAssessmentCaller,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const existing = await findCompetencyAssessmentTargetForCaller(
      this.prisma,
      id,
      tenantId,
      caller,
      TVET_ASSESSMENT_WRITE_ROLES,
    );
    assertCallerCanMutateCompetencyAssessment(existing, caller);
    await assertInstructorAssignedToUnit(
      this.prisma,
      tenantId,
      existing.unit_id,
      caller,
    );
    let overallResult: string | undefined = undefined;
    if (data.theory_result || data.practical_result) {
      const theoryResult =
        (data.theory_result as string) || existing.theory_result;
      const practicalResult =
        (data.practical_result as string) || existing.practical_result;
      overallResult =
        theoryResult === 'competent' && practicalResult === 'competent'
          ? 'competent'
          : 'not_yet_competent';
    }
    return this.prisma.competency_assessments.update({
      where: { id, tenant_id: tenantId },
      data: {
        ...data,
        ...(typeof data.assessment_date === 'string' && {
          assessment_date: toDateOnly(data.assessment_date),
        }),
        ...(overallResult && { overall_result: overallResult }),
        updated_at: new Date(),
      },
    });
  }

  async deleteCompetencyAssessment(
    id: string,
    tenantId: string,
    caller?: CompetencyAssessmentCaller,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    await findCompetencyAssessmentTargetForCaller(
      this.prisma,
      id,
      tenantId,
      caller,
      [UserRole.ADMIN],
    );
    return this.prisma.competency_assessments.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async getStudentCompetencyProgress(
    studentId: string,
    tenantId: string,
    programId?: string,
    actorUserId = MISSING_TVET_ACTOR,
  ) {
    await assertCompetencyProgressTarget(
      this.prisma,
      tenantId,
      studentId,
      programId,
      actorUserId,
    );
    const allUnits = await loadCompleteCompetencyProgressUnits(
      this.prisma,
      tenantId,
      studentId,
      programId,
    );
    const unitProgress = allUnits.map((unit) => {
      const {
        competency_assessments: unitAssessments,
        _count,
        ...unitView
      } = unit;
      const latestAssessment = unitAssessments[0];
      // FR-007: status comes only from the bound certification decision.
      const claim = unitCertificationClaim(latestAssessment);
      return {
        unit: unitView,
        status: claim.status,
        certification: claim.certification,
        latestAssessment,
        attemptCount: _count.competency_assessments,
      };
    });
    const counts = await queryCompetencyProgressCounts(
      this.prisma,
      tenantId,
      studentId,
      programId,
    );
    const { totalUnits, competentUnits } = counts;
    return {
      progress: unitProgress,
      summary: {
        ...counts,
        progressPercentage:
          totalUnits > 0 ? Math.round((competentUnits / totalUnits) * 100) : 0,
      },
    };
  }
}
