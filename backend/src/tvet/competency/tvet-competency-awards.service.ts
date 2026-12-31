import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { assertTvetCompetencyCapability } from '../../common/capabilities/tvet-competency.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencyAwardDecisionDto } from '../dto/tvet-competency-versions.dto';
import { stripTvetDigest } from './tvet-competency-attempts.helper';
import {
  evaluateTvetAwardEligibility,
  planTvetAwardDecision,
} from './tvet-competency-award';
import {
  TVET_AWARD_DECISION_SELECT,
  insertTvetAwardDecision,
  latestTvetAwardDecision,
  loadTvetAwardRule,
} from './tvet-competency-awards.helper';
import {
  resolveTvetCompetencyReplay,
  tvetCompetencyRequestDigest,
} from './tvet-competency-intent';
import { loadTvetProgrammeProjection } from './tvet-competency-projection.helper';
import {
  assertTvetCompetencyStudent,
  isTvetCompetencyUniqueViolation,
  requireTvetCompetencyStaff,
  resolveTvetCompetencySchool,
  type TvetCompetencyActor,
} from './tvet-competency-scope';

/** FR-013: human award decisions, append-only with supersession. */
@Injectable()
export class TvetCompetencyAwardsService {
  constructor(private readonly prisma: PrismaService) {}

  async decide(
    tenantId: string,
    studentId: string,
    dto: TvetCompetencyAwardDecisionDto,
    actor: TvetCompetencyActor,
  ) {
    assertTvetCompetencyCapability(
      'tvet.competency.award.decide',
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
      'award.decide',
      { student_id: studentId },
      dto,
    );
    const prior = await this.prisma.competency_award_decisions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: school.organizationId,
        intent_id: dto.intent_id,
      },
      select: TVET_AWARD_DECISION_SELECT,
    });
    if (resolveTvetCompetencyReplay(prior, digest) && prior)
      return stripTvetDigest(prior);
    await assertTvetCompetencyStudent(this.prisma, school, studentId);
    const program = await this.prisma.programs.findFirst({
      where: {
        id: dto.program_id,
        tenant_id: tenantId,
        organization_id: school.organizationId,
      },
      select: { id: true },
    });
    if (!program) throw new NotFoundException('Not found');
    const staffId = await requireTvetCompetencyStaff(
      this.prisma,
      school,
      actor.userId,
    );
    // INV-AUTHZ-599: any outcome this person recorded for this learner
    // disqualifies them as the decider, whatever the rule says.
    const recorded = await this.prisma.competency_component_outcomes.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: school.organizationId,
        student_id: studentId,
        assessor_staff_id: staffId,
      },
      select: { id: true },
    });
    if (recorded) {
      throw new ForbiddenException({
        code: ErrorCode.OPERATION_NOT_PERMITTED,
        message: 'An assessor of this learner cannot decide the award',
      });
    }
    const rule = await loadTvetAwardRule(this.prisma, school, dto.program_id);
    const projection = rule
      ? await loadTvetProgrammeProjection(
          this.prisma,
          school,
          studentId,
          dto.program_id,
        )
      : { rows: [], assessorIds: [] };
    const eligibility = evaluateTvetAwardEligibility(rule, projection.rows);
    const latest = await latestTvetAwardDecision(
      this.prisma,
      school,
      studentId,
      dto.program_id,
    );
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
      {
        latestDecisionId: latest?.id ?? null,
        assessorIdsOfRecord: projection.assessorIds,
      },
    );
    try {
      return await this.prisma.$transaction((tx) =>
        insertTvetAwardDecision(tx, school, actor.userId, {
          studentId,
          programId: dto.program_id,
          plan,
          reason: dto.reason,
          staffId,
          intentId: dto.intent_id,
          digest,
        }),
      );
    } catch (error) {
      if (!isTvetCompetencyUniqueViolation(error)) throw error;
      throw new ConflictException(
        'Another decision was recorded concurrently; reload',
      );
    }
  }
}
