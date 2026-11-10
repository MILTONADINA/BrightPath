import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { assertTvetCompetencyCapability } from '../../common/capabilities/tvet-competency.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencyOpenAttemptDto, TvetCompetencyRecordOutcomeDto } from '../dto/tvet-competency-versions.dto';
import { assertTvetEvidenceUse } from './tvet-competency-accommodation';
import { assertTvetAssessorAuthorized, assertTvetOutcomeNotRecorded, assertTvetVocabularyValue } from './tvet-competency-assessor';
import { evaluateTvetAttemptOpening } from './tvet-competency-attempt-policy';
import {
  TVET_ATTEMPT_SELECT,
  TVET_OUTCOME_SELECT,
  loadTvetAccommodations,
  loadTvetAssessorContext,
  loadTvetAttemptOutcomes,
  stripTvetDigest,
} from './tvet-competency-attempts.helper';
import { writeTvetCompetencyAudit } from './tvet-competency-audit.helper';
import { resolveTvetCompetencyReplay, tvetCompetencyRequestDigest } from './tvet-competency-intent';
import {
  assertTvetCompetencyStudent,
  isTvetCompetencyUniqueViolation,
  loadTvetCompetencyRule,
  requireTvetCompetencyStaff,
  resolveTvetCompetencySchool,
  tvetCompetencyJson,
  type TvetCompetencyActor,
  type TvetCompetencySchool,
} from './tvet-competency-scope';

/** FR-007/FR-009/FR-010: stable attempts and immutable component outcomes. */
@Injectable()
export class TvetCompetencyAttemptsService {
  constructor(private readonly prisma: PrismaService) {}

  async openAttempt(tenantId: string, studentId: string, unitKey: string, dto: TvetCompetencyOpenAttemptDto, actor: TvetCompetencyActor) {
    assertTvetCompetencyCapability('tvet.competency.attempt.open', actor.roles);
    const school = await resolveTvetCompetencySchool(this.prisma, tenantId, dto.organization_id, actor);
    const digest = tvetCompetencyRequestDigest('attempt.open', { student_id: studentId, unit_key: unitKey }, dto);
    const replay = await this.attemptByIntent(school, dto.intent_id, digest);
    if (replay) return replay;
    await assertTvetCompetencyStudent(this.prisma, school, studentId);
    const unit = await this.prisma.competency_unit_versions.findFirst({
      where: { id: dto.unit_version_id, unit_key: unitKey, tenant_id: tenantId, organization_id: school.organizationId },
      select: { id: true, rule_version_id: true },
    });
    if (!unit) throw new NotFoundException('Not found');
    const staffId = await requireTvetCompetencyStaff(this.prisma, school, actor.userId);
    const rule = await loadTvetCompetencyRule(this.prisma, school, unit.rule_version_id);
    const prior = await this.prisma.competency_attempts.findMany({
      where: { tenant_id: tenantId, organization_id: school.organizationId, student_id: studentId, unit_version_id: unit.id },
      orderBy: { attempt_no: 'desc' },
      take: 100,
      select: { attempt_no: true, opened_at: true },
    });
    const opening = evaluateTvetAttemptOpening(
      rule.attemptPolicy,
      prior.map((p) => ({ attemptNo: p.attempt_no, openedAt: p.opened_at })),
      new Date(),
      { costSettlementRef: dto.cost_settlement_ref ?? null, safetyConfirmed: dto.safety_confirmations },
    );
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.competency_attempts.create({
          data: {
            tenant_id: tenantId,
            organization_id: school.organizationId,
            student_id: studentId,
            unit_version_id: unit.id,
            rule_version_id: rule.id,
            attempt_no: opening.attemptNo,
            policy_snapshot: tvetCompetencyJson(opening.snapshot),
            support_offered: opening.supportOffered,
            appeal_state: 'none',
            opened_by: staffId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select: TVET_ATTEMPT_SELECT,
        });
        await writeTvetCompetencyAudit(tx, school, actor.userId, 'tvet.competency.attempt.open', 'competency_attempts', created.id, {
          unit_version_id: unit.id,
          rule_version_id: rule.id,
          attempt_no: created.attempt_no,
        });
        return created;
      });
      return { ...stripTvetDigest(row), outcomes: [] };
    } catch (error) {
      if (!isTvetCompetencyUniqueViolation(error)) throw error;
      const winner = await this.attemptByIntent(school, dto.intent_id, digest);
      if (winner) return winner;
      throw new ConflictException('Another attempt was opened concurrently; reload');
    }
  }

  async recordOutcome(tenantId: string, attemptId: string, dto: TvetCompetencyRecordOutcomeDto, actor: TvetCompetencyActor) {
    assertTvetCompetencyCapability('tvet.competency.outcome.record', actor.roles);
    const school = await resolveTvetCompetencySchool(this.prisma, tenantId, dto.organization_id, actor);
    const digest = tvetCompetencyRequestDigest('outcome.record', { attempt_id: attemptId }, dto);
    const prior = await this.prisma.competency_component_outcomes.findFirst({
      where: { tenant_id: tenantId, organization_id: school.organizationId, intent_id: dto.intent_id },
      select: TVET_OUTCOME_SELECT,
    });
    if (resolveTvetCompetencyReplay(prior, digest) && prior) return stripTvetDigest(prior);
    const attempt = await this.prisma.competency_attempts.findFirst({
      where: { id: attemptId, tenant_id: tenantId, organization_id: school.organizationId },
      select: { id: true, student_id: true, unit_version_id: true, rule_version_id: true },
    });
    const unit = attempt
      ? await this.prisma.competency_unit_versions.findFirst({
          where: { id: attempt.unit_version_id, tenant_id: tenantId, organization_id: school.organizationId },
          select: { unit_key: true },
        })
      : null;
    if (!attempt || !unit) throw new NotFoundException('Not found');
    const staffId = await requireTvetCompetencyStaff(this.prisma, school, actor.userId);
    const rule = await loadTvetCompetencyRule(this.prisma, school, attempt.rule_version_id);
    const ctx = await loadTvetAssessorContext(this.prisma, school, staffId, unit.unit_key);
    assertTvetAssessorAuthorized(rule, ctx, { unitKey: unit.unit_key, now: new Date() });
    const accommodations = await loadTvetAccommodations(this.prisma, school, attempt.student_id, attempt.unit_version_id);
    const accommodation = assertTvetEvidenceUse(
      rule,
      { componentKey: dto.component_key, evidenceForm: dto.evidence_form, accommodationId: dto.accommodation_id ?? null },
      { studentId: attempt.student_id, unitVersionId: attempt.unit_version_id },
      accommodations,
    );
    assertTvetVocabularyValue(rule, dto.value);
    const existing = await loadTvetAttemptOutcomes(this.prisma, school, attempt.id);
    assertTvetOutcomeNotRecorded(
      existing.map((o) => ({ componentKey: o.component_key, assessorId: o.assessor_staff_id })),
      dto.component_key,
      staffId,
    );
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.competency_component_outcomes.create({
          data: {
            tenant_id: tenantId,
            organization_id: school.organizationId,
            attempt_id: attempt.id,
            student_id: attempt.student_id,
            unit_version_id: attempt.unit_version_id,
            rule_version_id: rule.id,
            component_key: dto.component_key,
            value: dto.value,
            assessor_staff_id: staffId,
            evidence_form: dto.evidence_form,
            evidence_refs: tvetCompetencyJson(dto.evidence_refs),
            accommodation_id: accommodation?.id ?? null,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select: TVET_OUTCOME_SELECT,
        });
        await writeTvetCompetencyAudit(tx, school, actor.userId, 'tvet.competency.outcome.record', 'competency_component_outcomes', row.id, {
          attempt_id: attempt.id,
          component_key: dto.component_key,
          rule_version_id: rule.id,
        });
        return stripTvetDigest(row);
      });
    } catch (error) {
      if (!isTvetCompetencyUniqueViolation(error)) throw error;
      throw new DomainException(ErrorCode.COMPETENCY_OUTCOME_IMMUTABLE, 'This outcome was already recorded');
    }
  }

  private async attemptByIntent(school: TvetCompetencySchool, intentId: string, digest: string) {
    const row = await this.prisma.competency_attempts.findFirst({
      where: { tenant_id: school.tenantId, organization_id: school.organizationId, intent_id: intentId },
      select: TVET_ATTEMPT_SELECT,
    });
    if (!resolveTvetCompetencyReplay(row, digest) || !row) return null;
    const outcomes = await loadTvetAttemptOutcomes(this.prisma, school, row.id);
    return { ...stripTvetDigest(row), outcomes: outcomes.map(stripTvetDigest) };
  }
}
