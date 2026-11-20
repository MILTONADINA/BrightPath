import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { decideRecognitionPublish } from './graph-activities-policy-helper';
import {
  ACTIVITY_FACTS_PORT,
  type ActivityFactsPort,
  type LeafScope,
} from './activities-facts.port';
import {
  isUniqueViolation,
  writeActivityAudit,
} from './activities-leaf.helper';
import { replayRecognitionRecord } from './activities-result-replay.helper';
export interface PublishRecognitionInput {
  audience: string;
  intent_id: string;
}
export interface WithdrawPublicationInput {
  reason: string;
  intent_id: string;
}

/**
 * FR-005: a minimized recognition projection, separate from the private result.
 * Publication re-reads the learner's recognition consent at commit; withdrawal is
 * attributable and never touches activity_results.
 */
@Injectable()
export class ActivitiesRecognitionService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ACTIVITY_FACTS_PORT) private readonly facts: ActivityFactsPort,
  ) {}

  async publish(
    scope: LeafScope,
    actorUserId: string,
    resultId: string,
    input: PublishRecognitionInput,
  ) {
    const result = await this.prisma.activity_results.findFirst({
      where: {
        id: resultId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      select: { id: true, participation_id: true },
    });
    if (!result) throw new NotFoundException('Result not found');
    const replay = await this.prisma.activity_recognitions.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: input.intent_id,
      },
    });
    if (replay)
      return replayRecognitionRecord(replay, resultId, input, actorUserId);

    const participation =
      await this.prisma.activity_participation_records.findFirst({
        where: {
          id: result.participation_id,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
        },
        select: { learner_id: true },
      });
    if (!participation) throw new NotFoundException('Result not found');
    const consent = await this.facts.readConsent(
      scope,
      participation.learner_id,
      'activity_recognition',
    );
    const decision = decideRecognitionPublish({
      consent: consent.state,
      requestedAudience: input.audience,
      grantedAudience: consent.grantedAudience,
    });
    if (!decision.allowed) {
      await writeActivityAudit(this.prisma, {
        scope,
        actorUserId,
        action: 'activity.recognition.publish_refused',
        resourceType: 'activity_result',
        resourceId: resultId,
        status: 'refused',
        changes: { code: decision.code },
      });
      throw new DomainException(
        decision.code,
        'Recognition was not published.',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.activity_recognitions.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            result_id: resultId,
            state: 'PUBLISHED',
            audience: input.audience,
            minimization: 'label_only',
            consent_ref: consent.consentRef ?? '',
            consent_checked_at: consent.checkedAt,
            published_by: actorUserId,
            intent_id: input.intent_id,
          },
        });
        await writeActivityAudit(tx, {
          scope,
          actorUserId,
          action: 'activity.recognition.published',
          resourceType: 'activity_recognition',
          resourceId: row.id,
          status: 'success',
          changes: { audience: input.audience, minimization: 'label_only' },
        });
        return {
          recognition_id: row.id,
          state: 'PUBLISHED' as const,
          minimization: 'label_only' as const,
        };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new DomainException(
          ErrorCode.RESOURCE_ALREADY_EXISTS,
          'This result already has a published recognition',
        );
      }
      throw error;
    }
  }

  async withdraw(
    scope: LeafScope,
    actorUserId: string,
    recognitionId: string,
    input: WithdrawPublicationInput,
  ) {
    const row = await this.prisma.activity_recognitions.findFirst({
      where: {
        id: recognitionId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
    });
    if (!row) throw new NotFoundException('Recognition not found');
    if (
      row.state === 'WITHDRAWN' &&
      row.withdraw_intent_id === input.intent_id
    ) {
      return { recognition_id: row.id, state: 'WITHDRAWN' as const };
    }
    if (row.state !== 'PUBLISHED') {
      throw new DomainException(
        ErrorCode.RESOURCE_ALREADY_EXISTS,
        'Recognition is not published',
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const moved = await tx.activity_recognitions.updateMany({
        where: {
          id: recognitionId,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          state: 'PUBLISHED',
        },
        data: {
          state: 'WITHDRAWN',
          withdrawn_by: actorUserId,
          withdraw_reason: input.reason,
          withdraw_intent_id: input.intent_id,
          updated_at: new Date(),
        },
      });
      if (moved.count !== 1) {
        throw new DomainException(
          ErrorCode.RESOURCE_ALREADY_EXISTS,
          'Recognition is not published',
        );
      }
      await writeActivityAudit(tx, {
        scope,
        actorUserId,
        action: 'activity.recognition.withdrawn',
        resourceType: 'activity_recognition',
        resourceId: recognitionId,
        status: 'success',
        changes: { state: 'WITHDRAWN' },
      });
      return { recognition_id: recognitionId, state: 'WITHDRAWN' as const };
    });
  }
}
