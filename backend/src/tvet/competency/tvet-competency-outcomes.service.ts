import { Injectable, NotFoundException } from '@nestjs/common';
import { assertTvetCompetencyCapability } from '../../common/capabilities/tvet-competency.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencyRecordOutcomeDto } from '../dto/tvet-competency-versions.dto';
import { assertTvetLearnerInAssignedClass } from './tvet-competency-assigned-class.helper';
import { assertTvetEvidenceUse } from './tvet-competency-accommodation';
import {
  assertTvetAssessorAuthorized,
  assertTvetOutcomeNotRecorded,
  assertTvetVocabularyValue,
} from './tvet-competency-assessor';
import {
  TVET_OUTCOME_SELECT,
  loadTvetAccommodations,
  loadTvetAssessorContext,
  loadTvetAttemptOutcomes,
  stripTvetDigest,
} from './tvet-competency-attempts.helper';
import { insertTvetOutcome } from './tvet-competency-attempt-write.helper';
import {
  resolveTvetCompetencyReplay,
  tvetCompetencyRequestDigest,
} from './tvet-competency-intent';
import {
  isTvetCompetencyUniqueViolation,
  loadTvetCompetencyRule,
  requireTvetCompetencyStaff,
  resolveTvetCompetencySchool,
  type TvetCompetencyActor,
} from './tvet-competency-scope';

/** FR-007/FR-008: immutable component outcomes by authorized assessors. */
@Injectable()
export class TvetCompetencyOutcomesService {
  constructor(private readonly prisma: PrismaService) {}

  async recordOutcome(
    tenantId: string,
    attemptId: string,
    dto: TvetCompetencyRecordOutcomeDto,
    actor: TvetCompetencyActor,
  ) {
    assertTvetCompetencyCapability(
      'tvet.competency.outcome.record',
      actor.roles,
      undefined,
      actor.granted,
    );
    const school = await resolveTvetCompetencySchool(
      this.prisma,
      tenantId,
      dto.organization_id,
      actor,
    );
    const digest = tvetCompetencyRequestDigest(
      'outcome.record',
      { attempt_id: attemptId },
      dto,
    );
    const prior = await this.prisma.competency_component_outcomes.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: school.organizationId,
        intent_id: dto.intent_id,
      },
      select: TVET_OUTCOME_SELECT,
    });
    if (resolveTvetCompetencyReplay(prior, digest) && prior)
      return stripTvetDigest(prior);
    const attempt = await this.prisma.competency_attempts.findFirst({
      where: {
        id: attemptId,
        tenant_id: tenantId,
        organization_id: school.organizationId,
      },
      select: {
        id: true,
        student_id: true,
        unit_version_id: true,
        rule_version_id: true,
      },
    });
    const unit = attempt
      ? await this.prisma.competency_unit_versions.findFirst({
          where: {
            id: attempt.unit_version_id,
            tenant_id: tenantId,
            organization_id: school.organizationId,
          },
          select: { unit_key: true },
        })
      : null;
    if (!attempt || !unit) throw new NotFoundException('Not found');
    const staffId = await requireTvetCompetencyStaff(
      this.prisma,
      school,
      actor.userId,
    );
    await assertTvetLearnerInAssignedClass(
      this.prisma,
      school,
      { staffId, userId: actor.userId },
      attempt.student_id,
    );
    const rule = await loadTvetCompetencyRule(
      this.prisma,
      school,
      attempt.rule_version_id,
    );
    const now = new Date();
    const ctx = await loadTvetAssessorContext(
      this.prisma,
      school,
      staffId,
      unit.unit_key,
      now,
    );
    assertTvetAssessorAuthorized(rule, ctx, { unitKey: unit.unit_key, now });
    const accommodations = await loadTvetAccommodations(
      this.prisma,
      school,
      attempt.student_id,
      attempt.unit_version_id,
    );
    const accommodation = assertTvetEvidenceUse(
      rule,
      {
        componentKey: dto.component_key,
        evidenceForm: dto.evidence_form,
        accommodationId: dto.accommodation_id ?? null,
      },
      { studentId: attempt.student_id, unitVersionId: attempt.unit_version_id },
      accommodations,
    );
    assertTvetVocabularyValue(rule, dto.value);
    const existing = await loadTvetAttemptOutcomes(
      this.prisma,
      school,
      attempt.id,
    );
    assertTvetOutcomeNotRecorded(
      existing.map((o) => ({
        componentKey: o.component_key,
        assessorId: o.assessor_staff_id,
      })),
      dto.component_key,
      staffId,
    );
    try {
      return await this.prisma.$transaction((tx) =>
        insertTvetOutcome(tx, school, actor.userId, {
          attemptId: attempt.id,
          studentId: attempt.student_id,
          unitVersionId: attempt.unit_version_id,
          ruleVersionId: rule.id,
          staffId,
          accommodationId: accommodation?.id ?? null,
          dto,
          digest,
        }),
      );
    } catch (error) {
      if (!isTvetCompetencyUniqueViolation(error)) throw error;
      throw new DomainException(
        ErrorCode.COMPETENCY_OUTCOME_IMMUTABLE,
        'This outcome was already recorded',
      );
    }
  }
}
