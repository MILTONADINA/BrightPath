import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { toDateOnly } from '../counseling/counseling.helpers';
// prettier-ignore
import { findDuplicateCompetencyAssessment, COMPETENCY_ASSESSMENT_INCLUDE, queryCompetencyProgressCounts } from './tvet-assessments.helpers';
import { CompetencyAssessmentCaller } from './tvet-assessment-ownership';
import { assertCompetencyAssessmentTarget } from './tvet-instructor-scope.helper';
import { loadCompleteCompetencyProgressUnits } from './tvet-competency-progress.helper';
import { unitCertificationClaim } from './tvet-certification-claim.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
// prettier-ignore
import { legacyPlaceholderStatus, TVET_PENDING_STORED_RESULT, TVET_UNASSESSED_STORED_RESULT } from './competency/tvet-competency-legacy-projection';
// prettier-ignore
import { CompetencyAssessmentFilters, assertCompetencyProgressTarget, findCompetencyAssessmentsForCaller } from './tvet-assessment-read-helper';
import { MISSING_TVET_ACTOR } from './tvet-organization-scope.helper';

/** FR-009 replacement for every legacy competency-assessment write. */
export const TVET_ATTEMPT_COMPONENT_ROUTE =
  'POST /tvet/attempts/:attemptId/components';

/**
 * FR-009: an attempt is never overwritten or deleted in place. The legacy
 * PATCH/DELETE /tvet/assessments/:id refuse before any domain read or write;
 * a correction is a new attempt component outcome.
 */
export function legacyAssessmentInPlaceRefusal(
  operation: 'update' | 'delete',
): DomainException {
  return new DomainException(
    ErrorCode.COMPETENCY_OUTCOME_IMMUTABLE,
    'Competency assessments are never edited or deleted in place; record a new attempt component outcome instead',
    { operation, replacement: TVET_ATTEMPT_COMPONENT_ROUTE },
  );
}

/**
 * FR-002/FR-008/FR-009 for the legacy POST: the row carries no rule version,
 * so it is never classified. Nothing recorded stays `unassessed`, one
 * component stays `pending`; a row carrying both components would need the
 * rule-based derivation and is refused toward the attempt route (no
 * hard-coded AND, no failure default).
 */
export function legacyAssessmentStoredResult(
  theory: string | null | undefined,
  practical: string | null | undefined,
): string {
  const present = [theory, practical].filter(
    (v) => typeof v === 'string' && v !== '',
  ).length;
  if (present === 0) return TVET_UNASSESSED_STORED_RESULT;
  if (present === 1) return TVET_PENDING_STORED_RESULT;
  throw new DomainException(
    ErrorCode.COMPETENCY_COMPONENT_NOT_IN_RULE,
    'The legacy assessment path composes no rule, so no result can be derived; record component outcomes on an attempt instead',
    { replacement: TVET_ATTEMPT_COMPONENT_ROUTE },
  );
}

@Injectable()
export class TvetAssessmentsService {
  constructor(private prisma: PrismaService) {}
  async createCompetencyAssessment(
    data: Prisma.competency_assessmentsUncheckedCreateInput,
    caller?: CompetencyAssessmentCaller,
  ) {
    const overallResult = legacyAssessmentStoredResult(
      data.theory_result,
      data.practical_result,
    );
    await assertCompetencyAssessmentTarget(this.prisma, data, caller);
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

  /** FR-009: refused before any read; signature kept for the expand step. */
  updateCompetencyAssessment(
    _id: string,
    _data: Prisma.competency_assessmentsUncheckedUpdateInput,
    _tenantId: string,
    _caller?: CompetencyAssessmentCaller,
  ): Promise<never> {
    return Promise.reject(legacyAssessmentInPlaceRefusal('update'));
  }

  /** FR-009: refused before any read; signature kept for the expand step. */
  deleteCompetencyAssessment(
    _id: string,
    _tenantId: string,
    _caller?: CompetencyAssessmentCaller,
  ): Promise<never> {
    return Promise.reject(legacyAssessmentInPlaceRefusal('delete'));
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
        // Bound certification decides; with none, a legacy placeholder row
        // keeps its not_assessed / pending projection, anything else is
        // uncertified (never a claim from the legacy label).
        status: claim.certification
          ? claim.status
          : (legacyPlaceholderStatus(latestAssessment?.overall_result) ??
            claim.status),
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
