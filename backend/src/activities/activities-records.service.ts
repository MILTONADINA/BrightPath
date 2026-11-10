import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { decideParticipation } from '../common/graph-activities-policy-helper';
import {
  ACTIVITY_FACTS_PORT,
  type ActivityFactsPort,
  type LeafScope,
} from './activities-facts.port';
import {
  findActivityInScope,
  isUniqueViolation,
  writeActivityAudit,
} from './activities-leaf.helper';

export interface EnrolInput {
  learner_id: string;
  period_id: string;
  intent_id: string;
}

/**
 * FR-002 / FR-009: one consented participation per learner, activity and period,
 * replay-safe on intent_id, withdrawal ends the participation without creating
 * any conduct or ability judgment (no result, achievement or publication row).
 */
@Injectable()
export class ActivitiesRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ACTIVITY_FACTS_PORT) private readonly facts: ActivityFactsPort,
  ) {}

  async enrolLearner(
    scope: LeafScope,
    actorUserId: string,
    activityId: string,
    input: EnrolInput,
  ) {
    await findActivityInScope(this.prisma, scope, activityId);
    const replay = await this.findReplay(scope, input.intent_id);
    if (replay) return this.replayOutcome(replay, activityId, input);

    if (!(await this.facts.learnerExistsInLeaf(scope, input.learner_id))) {
      throw new NotFoundException('Learner not found');
    }
    const eligible = await this.facts.learnerEligibleInLeaf(
      scope,
      input.learner_id,
    );
    const consent = await this.facts.readConsent(
      scope,
      input.learner_id,
      'activity_participation',
    );
    const custody = await this.facts.readCustody(scope, input.learner_id);
    const decision = decideParticipation({
      consent: consent.state,
      custody: custody.state,
      learnerActiveInLeaf: eligible,
    });
    if (!decision.allowed) {
      await writeActivityAudit(this.prisma, {
        scope,
        actorUserId,
        action: 'activity.participation.refused',
        resourceType: 'activity',
        resourceId: activityId,
        status: 'refused',
        changes: { code: decision.code, period_id: input.period_id },
      });
      throw new DomainException(
        decision.code,
        'Participation was not recorded.',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.activity_participation_records.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            activity_id: activityId,
            learner_id: input.learner_id,
            period_id: input.period_id,
            status: 'enrolled',
            consent_ref: consent.consentRef ?? '',
            custody_ref: custody.custodyRef ?? '',
            consent_checked_at: consent.checkedAt,
            custody_checked_at: custody.checkedAt,
            eligibility_checked_at: new Date(),
            intent_id: input.intent_id,
            created_by: actorUserId,
          },
        });
        await writeActivityAudit(tx, {
          scope,
          actorUserId,
          action: 'activity.participation.recorded',
          resourceType: 'activity_participation',
          resourceId: row.id,
          status: 'success',
          changes: { period_id: input.period_id, status: 'enrolled' },
        });
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.findReplay(scope, input.intent_id);
      if (raced) return this.replayOutcome(raced, activityId, input);
      throw new DomainException(
        ErrorCode.RESOURCE_ALREADY_EXISTS,
        'Learner is already enrolled for this period',
      );
    }
  }

  async withdrawParticipation(
    scope: LeafScope,
    actorUserId: string,
    participationId: string,
  ) {
    const row = await this.prisma.activity_participation_records.findFirst({
      where: {
        id: participationId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
    });
    if (!row) throw new NotFoundException('Participation not found');
    if (row.status === 'withdrawn') {
      throw new DomainException(
        ErrorCode.RESOURCE_ALREADY_EXISTS,
        'Participation is already withdrawn',
      );
    }
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.activity_participation_records.update({
        where: { id: participationId },
        data: { status: 'withdrawn', effective_to: now, updated_at: now },
      });
      await writeActivityAudit(tx, {
        scope,
        actorUserId,
        action: 'activity.participation.withdrawn',
        resourceType: 'activity_participation',
        resourceId: participationId,
        status: 'success',
        changes: { status: 'withdrawn' },
      });
      return updated;
    });
  }

  private findReplay(scope: LeafScope, intentId: string) {
    return this.prisma.activity_participation_records.findFirst({
      where: {
        tenant_id: scope.tenantId,
        intent_id: intentId,
        organization_id: scope.organizationId,
      },
    });
  }

  private replayOutcome(
    row: {
      id: string;
      activity_id: string;
      learner_id: string;
      period_id: string;
    },
    activityId: string,
    input: EnrolInput,
  ) {
    const same =
      row.activity_id === activityId &&
      row.learner_id === input.learner_id &&
      row.period_id === input.period_id;
    if (!same) {
      throw new DomainException(
        ErrorCode.ACTIVITY_INTENT_CONFLICT,
        'This intent was already used for a different request',
      );
    }
    return row;
  }
}
