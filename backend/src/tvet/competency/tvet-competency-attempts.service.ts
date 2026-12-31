import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { assertTvetCompetencyCapability } from '../../common/capabilities/tvet-competency.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencyOpenAttemptDto } from '../dto/tvet-competency-versions.dto';
import { evaluateTvetAttemptOpening } from './tvet-competency-attempt-policy';
import { insertTvetAttempt } from './tvet-competency-attempt-write.helper';
import {
  TVET_ATTEMPT_SELECT,
  loadTvetAttemptOutcomes,
  stripTvetDigest,
} from './tvet-competency-attempts.helper';
import {
  resolveTvetCompetencyReplay,
  tvetCompetencyRequestDigest,
} from './tvet-competency-intent';
import {
  assertTvetCompetencyStudent,
  isTvetCompetencyUniqueViolation,
  loadTvetCompetencyRule,
  requireTvetCompetencyStaff,
  resolveTvetCompetencySchool,
  type TvetCompetencyActor,
  type TvetCompetencySchool,
} from './tvet-competency-scope';

/** FR-009/FR-010: stable-identity attempts opened under the policy. */
@Injectable()
export class TvetCompetencyAttemptsService {
  constructor(private readonly prisma: PrismaService) {}

  async openAttempt(
    tenantId: string,
    studentId: string,
    unitKey: string,
    dto: TvetCompetencyOpenAttemptDto,
    actor: TvetCompetencyActor,
  ) {
    assertTvetCompetencyCapability(
      'tvet.competency.attempt.open',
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
      'attempt.open',
      { student_id: studentId, unit_key: unitKey },
      dto,
    );
    const replay = await this.attemptByIntent(school, dto.intent_id, digest);
    if (replay) return replay;
    await assertTvetCompetencyStudent(this.prisma, school, studentId);
    const unit = await this.prisma.competency_unit_versions.findFirst({
      where: {
        id: dto.unit_version_id,
        unit_key: unitKey,
        tenant_id: tenantId,
        organization_id: school.organizationId,
      },
      select: { id: true, rule_version_id: true },
    });
    if (!unit) throw new NotFoundException('Not found');
    const staffId = await requireTvetCompetencyStaff(
      this.prisma,
      school,
      actor.userId,
    );
    const rule = await loadTvetCompetencyRule(
      this.prisma,
      school,
      unit.rule_version_id,
    );
    const prior = await this.prisma.competency_attempts.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: school.organizationId,
        student_id: studentId,
        unit_version_id: unit.id,
      },
      orderBy: { attempt_no: 'desc' },
      take: 100,
      select: { attempt_no: true, opened_at: true },
    });
    const opening = evaluateTvetAttemptOpening(
      rule.attemptPolicy,
      prior.map((p) => ({ attemptNo: p.attempt_no, openedAt: p.opened_at })),
      new Date(),
      {
        // No verifiable settlement source exists yet: a cost-required policy
        // refuses (fail closed) rather than trusting a client reference.
        costSettlementRef: null,
        safetyConfirmed: dto.safety_confirmations,
      },
    );
    try {
      const row = await this.prisma.$transaction((tx) =>
        insertTvetAttempt(tx, school, actor.userId, {
          studentId,
          unitVersionId: unit.id,
          ruleVersionId: rule.id,
          opening,
          staffId,
          intentId: dto.intent_id,
          digest,
        }),
      );
      return { ...stripTvetDigest(row), outcomes: [] };
    } catch (error) {
      if (!isTvetCompetencyUniqueViolation(error)) throw error;
      const winner = await this.attemptByIntent(school, dto.intent_id, digest);
      if (winner) return winner;
      throw new ConflictException(
        'Another attempt was opened concurrently; reload',
      );
    }
  }

  private async attemptByIntent(
    school: TvetCompetencySchool,
    intentId: string,
    digest: string,
  ) {
    const row = await this.prisma.competency_attempts.findFirst({
      where: {
        tenant_id: school.tenantId,
        organization_id: school.organizationId,
        intent_id: intentId,
      },
      select: TVET_ATTEMPT_SELECT,
    });
    if (!resolveTvetCompetencyReplay(row, digest) || !row) return null;
    const outcomes = await loadTvetAttemptOutcomes(this.prisma, school, row.id);
    return { ...stripTvetDigest(row), outcomes: outcomes.map(stripTvetDigest) };
  }
}
