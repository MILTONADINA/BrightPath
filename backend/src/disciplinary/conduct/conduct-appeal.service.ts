import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductFileAppealDto } from '../dto/conduct-appeal.dto';
import { intakeRequestDigest, runConductGate } from './conduct-intake.helper';
import { assertConductCaseInActorSchool } from './conduct-case-scope.helper';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import { ConductGateError } from './conduct-errors';
import {
  assertAppealChannelAvailable,
  assertAppealTimely,
} from './conduct-appeal.policy';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

const APPEAL_REUSED_MESSAGE = 'intent_id was already used for another request';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * FR-013 / US-60.6: a timely appeal of a substantiated, final hearing finding is
 * filed under the school's policy window and decided by an unconflicted current
 * reviewer. Each appeal and decision is an append-only record; the finding and
 * hearing rows are never rewritten.
 */
@Injectable()
export class ConductAppealService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policies: ConductPolicyVersionService,
  ) {}

  async file(
    tenantId: string,
    actorId: string,
    hearingId: string,
    dto: ConductFileAppealDto,
    now: Date = new Date(),
  ) {
    const hearing = await this.prisma.disciplinary_hearings.findFirst({
      where: { id: hearingId, tenant_id: tenantId },
      select: {
        id: true,
        incident_id: true,
        decision: true,
        is_final: true,
        finalized_at: true,
      },
    });
    if (!hearing) throw new NotFoundException('Hearing not found');
    const incident = await this.prisma.behavior_incidents.findFirst({
      where: { id: hearing.incident_id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, student_id: true },
    });
    if (!incident) throw new NotFoundException('Hearing not found');
    const student = await this.prisma.students.findFirst({
      where: { id: incident.student_id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Hearing not found');
    // CONDUCT-SCOPE-appeal: an appeal is filed only on a hearing in the caller's school.
    await assertConductCaseInActorSchool(
      this.prisma,
      tenantId,
      actorId,
      student.organization_id,
      DISCIPLINE_MANAGE_ROLES,
      'Hearing not found',
    );

    const digest = intakeRequestDigest({
      ...dto,
      hearing_id: hearingId,
      actor_id: actorId,
    });
    const replay = await this.prisma.conduct_appeals.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.request_digest !== digest) {
        throw new ConflictException(APPEAL_REUSED_MESSAGE);
      }
      return { id: replay.id, replayed: true };
    }

    // A non-substantiated or non-final hearing has no finding to appeal.
    runConductGate(() => {
      if (!hearing.is_final || hearing.decision !== 'substantiated') {
        throw new ConductGateError(
          'FINDING_NOT_VALID',
          'Only a final, substantiated finding can be appealed',
        );
      }
    });
    // US-60.6 / FR-013: a final hearing without a recorded instant is refused
    // rather than guessed; the window never falls back to updated_at.
    const findingDecidedAt = runConductGate(() => {
      if (!hearing.finalized_at) {
        throw new ConductGateError(
          'FINDING_NOT_VALID',
          'The finding has no recorded finalization instant',
        );
      }
      return hearing.finalized_at;
    });
    const policy = await this.policies.activeForSchool(
      tenantId,
      student.organization_id,
      now,
    );
    const applied = runConductGate(() => {
      // FR-015: no policy or no configured window refuses; nothing is defaulted.
      if (!policy || policy.appeal_window_days === null) {
        throw new ConductGateError(
          'POLICY_MISSING',
          'No conduct policy with an appeal window is in force for this school',
        );
      }
      // US-60.6 / FR-013: the window runs from the recorded finalization instant.
      assertAppealTimely({
        findingDecidedAt: findingDecidedAt.toISOString(),
        appealFiledAt: now.toISOString(),
        windowDays: policy.appeal_window_days,
        deadlineExceptionId: dto.deadline_exception_id ?? null,
      });
      assertAppealChannelAvailable({
        channelAvailable: dto.channel_available,
        accessibilityOrOutageExceptionId: dto.channel_exception_id ?? null,
      });
      return { policyId: policy.id, windowDays: policy.appeal_window_days };
    });

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.conduct_appeals.create({
          data: {
            tenant_id: tenantId,
            organization_id: student.organization_id,
            student_id: student.id,
            behavior_incident_id: incident.id,
            hearing_id: hearing.id,
            policy_version_id: applied.policyId,
            intent_id: dto.intent_id,
            request_digest: digest,
            appellant_user_id: actorId,
            filed_at: now,
            finding_decided_at: findingDecidedAt,
            window_days_applied: applied.windowDays,
            deadline_exception_id: dto.deadline_exception_id ?? null,
            channel_available: dto.channel_available,
            channel_exception_id: dto.channel_exception_id ?? null,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.appeal.filed',
            resource_type: 'conduct_appeal',
            resource_id: row.id,
            school_id: student.organization_id,
            status: 'success',
          },
        });
        return row;
      });
      return { id: created.id, replayed: false };
    } catch (error) {
      if (isUniqueViolation(error))
        throw new ConflictException(APPEAL_REUSED_MESSAGE);
      throw error;
    }
  }
}
