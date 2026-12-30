import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DecideAppealDto } from '../dto/conduct-appeal.dto';
import { ConductGateError } from './conduct-errors';
import { runConductGate } from './conduct-intake.helper';
import { assertConductCaseInActorSchool } from './conduct-case-scope.helper';
import {
  DISCIPLINE_MANAGE_ROLES,
  DISCIPLINE_READ_ROLES,
} from '../disciplinary-access';
import {
  AppealReviewer,
  assertReviewerEligible,
  projectAfterAppeal,
} from './conduct-appeal.policy';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

const APPEAL_DECIDED_MESSAGE = 'The appeal has already been decided';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * FR-013 / US-60.6: a non-conflicted, current reviewer decides a filed appeal
 * once, with reasons. The decision is an append-only row; the learner projection
 * shows an overturn while the original finding stays in the lawful history.
 */
@Injectable()
export class ConductAppealDecisionService {
  constructor(private readonly prisma: PrismaService) {}

  async decide(
    tenantId: string,
    actorId: string,
    appealId: string,
    dto: DecideAppealDto,
  ) {
    const appeal = await this.prisma.conduct_appeals.findFirst({
      where: { id: appealId, tenant_id: tenantId },
      select: {
        id: true,
        organization_id: true,
        hearing_id: true,
        behavior_incident_id: true,
        appellant_user_id: true,
      },
    });
    if (!appeal) throw new NotFoundException('Appeal not found');
    // CONDUCT-SCOPE-appeal-decision: the appeal's school must be the caller's.
    await assertConductCaseInActorSchool(
      this.prisma,
      tenantId,
      actorId,
      appeal.organization_id,
      DISCIPLINE_MANAGE_ROLES,
      'Appeal not found',
    );
    const hearing = await this.prisma.disciplinary_hearings.findFirst({
      where: { id: appeal.hearing_id, tenant_id: tenantId },
      select: { presided_by: true },
    });
    const incident = await this.prisma.behavior_incidents.findFirst({
      where: { id: appeal.behavior_incident_id, tenant_id: tenantId },
      select: { reported_by: true },
    });
    if (!hearing || !incident) throw new NotFoundException('Appeal not found');
    const reviewerUser = await this.prisma.public_users.findFirst({
      where: { id: actorId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    // FR-009 / FR-013: the conflict status is the latest register entry for this
    // reviewer and case, never a default. No entry means "not checked".
    const latestCheck = await this.prisma.conduct_conflict_checks.findFirst({
      where: {
        tenant_id: tenantId,
        behavior_incident_id: appeal.behavior_incident_id,
        person_user_id: actorId,
        role: 'appeal_reviewer',
      },
      orderBy: { checked_at: 'desc' },
      select: { conflict_declared: true },
    });
    const reviewer: AppealReviewer = {
      id: actorId,
      conflictChecked: latestCheck !== null,
      conflicted: latestCheck?.conflict_declared === true,
      current: reviewerUser !== null,
      decidedFirstInstance: hearing.presided_by === actorId,
      participatedInCase:
        actorId === appeal.appellant_user_id ||
        actorId === incident.reported_by,
    };
    runConductGate(() => assertReviewerEligible(reviewer));
    runConductGate(() => {
      if (dto.reasons.trim() === '') {
        throw new ConductGateError(
          'REASONS_MISSING',
          'An appeal decision needs reasons',
        );
      }
    });

    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.conduct_appeal_decisions.create({
          data: {
            tenant_id: tenantId,
            appeal_id: appeal.id,
            outcome: dto.outcome,
            reasons: dto.reasons,
            reviewer_user_id: actorId,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.appeal.decided',
            resource_type: 'conduct_appeal',
            resource_id: appeal.id,
            school_id: appeal.organization_id,
            status: 'success',
          },
        });
        return { id: row.id, appeal_id: appeal.id, outcome: row.outcome };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(APPEAL_DECIDED_MESSAGE);
      }
      throw error;
    }
  }

  /** The learner projection after the appeal: correction shown, history kept. */
  async projection(tenantId: string, actorId: string, appealId: string) {
    const appeal = await this.prisma.conduct_appeals.findFirst({
      where: { id: appealId, tenant_id: tenantId },
      select: { id: true, hearing_id: true, organization_id: true },
    });
    if (!appeal) throw new NotFoundException('Appeal not found');
    await assertConductCaseInActorSchool(
      this.prisma,
      tenantId,
      actorId,
      appeal.organization_id,
      DISCIPLINE_READ_ROLES,
      'Appeal not found',
    );
    const decision = await this.prisma.conduct_appeal_decisions.findFirst({
      where: { appeal_id: appeal.id, tenant_id: tenantId },
      select: {
        id: true,
        outcome: true,
        reasons: true,
        reviewer_user_id: true,
        decided_at: true,
      },
    });
    const projected = projectAfterAppeal(
      appeal.hearing_id,
      'substantiated',
      decision
        ? {
            // The appeal is the correcting act; its decision is the history entry.
            id: appeal.id,
            findingId: appeal.hearing_id,
            outcome: decision.outcome as 'upheld' | 'overturned',
            reasons: decision.reasons,
            decidedAt: decision.decided_at.toISOString(),
            reviewerId: decision.reviewer_user_id,
          }
        : null,
    );
    return {
      appeal_id: appeal.id,
      decided: decision !== null,
      ...projected,
    };
  }
}
