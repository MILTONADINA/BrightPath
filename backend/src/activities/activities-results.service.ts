import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LeafScope } from './activities-facts.port';
import {
  isUniqueViolation,
  writeActivityAudit,
} from './activities-leaf.helper';
import {
  findResultVersionByIntent,
  replayResultRecord,
} from './activities-result-replay.helper';

export interface RecordResultInput {
  participation_id: string;
  value: string;
  source_ref: string;
  intent_id: string;
}

/**
 * FR-004: recording a result creates a private, attributable first version. It
 * writes only result rows and audit: no recognition, media publication or
 * merit/conduct label is created (recognition stays WITHHELD).
 */
@Injectable()
export class ActivitiesResultsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordResult(
    scope: LeafScope,
    actorUserId: string,
    eventId: string,
    input: RecordResultInput,
  ) {
    const event = await this.prisma.activity_events.findFirst({
      where: {
        id: eventId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      select: { id: true, activity_id: true },
    });
    if (!event) throw new NotFoundException('Event not found');
    const bound = {
      actorUserId,
      value: input.value,
      source_ref: input.source_ref,
      resultId: null,
    };
    const replay = await findResultVersionByIntent(
      this.prisma,
      scope,
      input.intent_id,
    );
    if (replay)
      return replayResultRecord(this.prisma, scope, replay, {
        ...bound,
        participationId: input.participation_id,
      });

    const participation =
      await this.prisma.activity_participation_records.findFirst({
        where: {
          id: input.participation_id,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
        },
        select: { id: true, activity_id: true, status: true },
      });
    if (!participation) throw new NotFoundException('Participation not found');
    if (
      participation.activity_id !== event.activity_id ||
      participation.status !== 'enrolled'
    ) {
      throw new DomainException(
        ErrorCode.ACTIVITY_NOT_PARTICIPANT,
        'This learner is not an active participant in this activity',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const result = await tx.activity_results.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            participation_id: input.participation_id,
          },
        });
        await tx.activity_result_versions.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            result_id: result.id,
            version: 1,
            value: input.value,
            source_ref: input.source_ref,
            recorded_by: actorUserId,
            intent_id: input.intent_id,
          },
        });
        await writeActivityAudit(tx, {
          scope,
          actorUserId,
          action: 'activity.result.recorded',
          resourceType: 'activity_result',
          resourceId: result.id,
          status: 'success',
          changes: { version: 1 },
        });
        return {
          result_id: result.id,
          version: 1,
          recognition: 'WITHHELD' as const,
        };
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await findResultVersionByIntent(
        this.prisma,
        scope,
        input.intent_id,
      );
      if (raced)
        return replayResultRecord(this.prisma, scope, raced, {
          ...bound,
          participationId: input.participation_id,
        });
      throw new DomainException(
        ErrorCode.RESOURCE_ALREADY_EXISTS,
        'A result is already recorded; correct it instead',
      );
    }
  }
}
