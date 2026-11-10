import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { assertTvetCompetencyCapability } from '../../common/capabilities/tvet-competency.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  TvetCompetencyApproveAccommodationDto,
  TvetCompetencyAwardDecisionDto,
} from '../dto/tvet-competency-versions.dto';
import { assertTvetAccommodationDefined } from './tvet-competency-accommodation';
import { stripTvetDigest } from './tvet-competency-attempts.helper';
import { writeTvetCompetencyAudit } from './tvet-competency-audit.helper';
import { evaluateTvetAwardEligibility, planTvetAwardDecision } from './tvet-competency-award';
import { TVET_AWARD_DECISION_SELECT, latestTvetAwardDecision, loadTvetAwardRule } from './tvet-competency-awards.helper';
import { resolveTvetCompetencyReplay, tvetCompetencyRequestDigest } from './tvet-competency-intent';
import { loadTvetProgrammeProjection } from './tvet-competency-projection.helper';
import {
  assertTvetCompetencyStudent,
  isTvetCompetencyUniqueViolation,
  loadTvetCompetencyRule,
  requireTvetCompetencyStaff,
  resolveTvetCompetencySchool,
  tvetCompetencyJson,
  type TvetCompetencyActor,
} from './tvet-competency-scope';

/** FR-006 approvals and FR-013 human award decisions (append-only). */
@Injectable()
export class TvetCompetencyAwardsService {
  constructor(private readonly prisma: PrismaService) {}

  async decide(tenantId: string, studentId: string, dto: TvetCompetencyAwardDecisionDto, actor: TvetCompetencyActor) {
    assertTvetCompetencyCapability('tvet.competency.award.decide', actor.roles);
    const school = await resolveTvetCompetencySchool(this.prisma, tenantId, dto.organization_id, actor);
    const digest = tvetCompetencyRequestDigest('award.decide', { student_id: studentId }, dto);
    const prior = await this.prisma.competency_award_decisions.findFirst({
      where: { tenant_id: tenantId, organization_id: school.organizationId, intent_id: dto.intent_id },
      select: TVET_AWARD_DECISION_SELECT,
    });
    if (resolveTvetCompetencyReplay(prior, digest) && prior) return stripTvetDigest(prior);
    await assertTvetCompetencyStudent(this.prisma, school, studentId);
    const program = await this.prisma.programs.findFirst({
      where: { id: dto.program_id, tenant_id: tenantId, organization_id: school.organizationId },
      select: { id: true },
    });
    if (!program) throw new NotFoundException('Not found');
    const staffId = await requireTvetCompetencyStaff(this.prisma, school, actor.userId);
    const rule = await loadTvetAwardRule(this.prisma, school, dto.program_id);
    const projection = rule
      ? await loadTvetProgrammeProjection(this.prisma, school, studentId, dto.program_id)
      : { rows: [], assessorIds: [] };
    const eligibility = evaluateTvetAwardEligibility(rule, projection.rows);
    const latest = await latestTvetAwardDecision(this.prisma, school, studentId, dto.program_id);
    const plan = planTvetAwardDecision(
      rule,
      eligibility,
      {
        decision: dto.decision,
        deciderStaffId: staffId,
        reason: dto.reason,
        ruleVersionId: dto.rule_version_id,
        baseDecisionId: dto.base_decision_id ?? null,
      },
      { latestDecisionId: latest?.id ?? null, assessorIdsOfRecord: projection.assessorIds },
    );
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.competency_award_decisions.create({
          data: {
            tenant_id: tenantId,
            organization_id: school.organizationId,
            student_id: studentId,
            program_id: dto.program_id,
            rule_version_id: plan.ruleVersionId,
            decision: plan.decision,
            evidence_set: tvetCompetencyJson(plan.evidenceOutcomeIds),
            reason: dto.reason,
            decided_by: staffId,
            supersedes: plan.supersedes,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select: TVET_AWARD_DECISION_SELECT,
        });
        await writeTvetCompetencyAudit(tx, school, actor.userId, 'tvet.competency.award.decide', 'competency_award_decisions', row.id, {
          decision: plan.decision,
          rule_version_id: plan.ruleVersionId,
          supersedes: plan.supersedes,
        });
        return stripTvetDigest(row);
      });
    } catch (error) {
      if (!isTvetCompetencyUniqueViolation(error)) throw error;
      throw new ConflictException('Another decision was recorded concurrently; reload');
    }
  }

  async approveAccommodation(tenantId: string, dto: TvetCompetencyApproveAccommodationDto, actor: TvetCompetencyActor) {
    assertTvetCompetencyCapability('tvet.competency.accommodation.approve', actor.roles);
    const school = await resolveTvetCompetencySchool(this.prisma, tenantId, dto.organization_id, actor);
    const digest = tvetCompetencyRequestDigest('accommodation.approve', {}, dto);
    const select = {
      id: true, student_id: true, unit_version_id: true, rule_version_id: true, accommodation_key: true,
      approved_by: true, approval_reference: true, withdrawn: true, supersedes: true, created_at: true, request_digest: true,
    } as const;
    const prior = await this.prisma.competency_accommodations.findFirst({
      where: { tenant_id: tenantId, organization_id: school.organizationId, intent_id: dto.intent_id },
      select,
    });
    if (resolveTvetCompetencyReplay(prior, digest) && prior) return stripTvetDigest(prior);
    await assertTvetCompetencyStudent(this.prisma, school, dto.student_id);
    const unit = await this.prisma.competency_unit_versions.findFirst({
      where: { id: dto.unit_version_id, tenant_id: tenantId, organization_id: school.organizationId, rule_version_id: dto.rule_version_id },
      select: { id: true },
    });
    const superseded = dto.supersedes
      ? await this.prisma.competency_accommodations.findFirst({
          where: { id: dto.supersedes, tenant_id: tenantId, organization_id: school.organizationId, student_id: dto.student_id, unit_version_id: dto.unit_version_id },
          select: { id: true },
        })
      : null;
    if (!unit || (dto.supersedes && !superseded)) throw new NotFoundException('Not found');
    const rule = await loadTvetCompetencyRule(this.prisma, school, dto.rule_version_id);
    assertTvetAccommodationDefined(rule, dto.accommodation_key);
    const staffId = await requireTvetCompetencyStaff(this.prisma, school, actor.userId);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.competency_accommodations.create({
          data: {
            tenant_id: tenantId,
            organization_id: school.organizationId,
            student_id: dto.student_id,
            unit_version_id: unit.id,
            rule_version_id: rule.id,
            accommodation_key: dto.accommodation_key,
            approved_by: staffId,
            approval_reference: dto.approval_reference,
            withdrawn: dto.withdrawn,
            supersedes: dto.supersedes ?? null,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select,
        });
        await writeTvetCompetencyAudit(tx, school, actor.userId, 'tvet.competency.accommodation.approve', 'competency_accommodations', row.id, {
          unit_version_id: unit.id,
          rule_version_id: rule.id,
          withdrawn: dto.withdrawn,
        });
        return stripTvetDigest(row);
      });
    } catch (error) {
      if (!isTvetCompetencyUniqueViolation(error)) throw error;
      throw new ConflictException('This accommodation was already superseded; reload');
    }
  }
}
