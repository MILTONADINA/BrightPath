import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { decideMediaPublish } from './graph-activities-policy-helper';
import {
  ACTIVITY_FACTS_PORT,
  type ActivityFactsPort,
  type LeafScope,
} from './activities-facts.port';
import {
  isUniqueViolation,
  writeActivityAudit,
} from './activities-leaf.helper';

export interface PublishMediaInput {
  media_object_id: string;
  learner_id: string;
  audience: string;
  intent_id: string;
}

/**
 * FR-006: one specific media object for one learner. Only learner-purpose media
 * consent authorizes it; enrolment or a result never does. Scan state is read at
 * commit and must be USABLE. Private evidence is never deleted by a denial.
 */
@Injectable()
export class ActivitiesMediaService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ACTIVITY_FACTS_PORT) private readonly facts: ActivityFactsPort,
  ) {}

  async publish(
    scope: LeafScope,
    actorUserId: string,
    input: PublishMediaInput,
  ) {
    if (!(await this.facts.learnerExistsInLeaf(scope, input.learner_id))) {
      throw new NotFoundException('Learner not found');
    }
    const replay = await this.prisma.activity_media_publications.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: input.intent_id,
      },
    });
    if (replay) {
      if (
        replay.media_object_id !== input.media_object_id ||
        replay.learner_id !== input.learner_id ||
        replay.audience !== input.audience ||
        replay.published_by !== actorUserId
      ) {
        throw new DomainException(
          ErrorCode.ACTIVITY_INTENT_CONFLICT,
          'This intent was already used for a different request',
        );
      }
      return { media_publication_id: replay.id, state: replay.state };
    }

    const consent = await this.facts.readConsent(
      scope,
      input.learner_id,
      'activity_media',
    );
    const scan = await this.facts.readMediaScan(scope, input.media_object_id);
    const decision = decideMediaPublish({
      consent: consent.state,
      scan,
      requestedAudience: input.audience,
      grantedAudience: consent.grantedAudience,
    });
    if (!decision.allowed) {
      await writeActivityAudit(this.prisma, {
        scope,
        actorUserId,
        action: 'activity.media.publish_denied',
        resourceType: 'activity_media',
        resourceId: input.media_object_id,
        status: 'refused',
        changes: { code: decision.code },
      });
      throw new DomainException(
        decision.code,
        'The image was not published. It stays private.',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.activity_media_publications.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            media_object_id: input.media_object_id,
            learner_id: input.learner_id,
            consent_ref: consent.consentRef ?? '',
            consent_checked_at: consent.checkedAt,
            audience: input.audience,
            scan_state_at_publish: 'USABLE',
            state: 'PUBLISHED',
            published_by: actorUserId,
            intent_id: input.intent_id,
          },
        });
        await writeActivityAudit(tx, {
          scope,
          actorUserId,
          action: 'activity.media.published',
          resourceType: 'activity_media',
          resourceId: row.id,
          status: 'success',
          changes: { audience: input.audience },
        });
        return { media_publication_id: row.id, state: 'PUBLISHED' as const };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new DomainException(
          ErrorCode.RESOURCE_ALREADY_EXISTS,
          'This image is already published to this learner',
        );
      }
      throw error;
    }
  }

  async withdraw(
    scope: LeafScope,
    actorUserId: string,
    publicationId: string,
    reason: string,
    intentId: string,
  ) {
    const row = await this.prisma.activity_media_publications.findFirst({
      where: {
        id: publicationId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
    });
    if (!row) throw new NotFoundException('Publication not found');
    if (row.state !== 'PUBLISHED') {
      throw new DomainException(
        ErrorCode.RESOURCE_ALREADY_EXISTS,
        'Publication is not published',
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const moved = await tx.activity_media_publications.updateMany({
        where: {
          id: publicationId,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          state: 'PUBLISHED',
        },
        data: {
          state: 'WITHDRAWN',
          withdrawn_by: actorUserId,
          withdraw_reason: reason,
          withdraw_intent_id: intentId,
          updated_at: new Date(),
        },
      });
      if (moved.count !== 1) {
        throw new DomainException(
          ErrorCode.RESOURCE_ALREADY_EXISTS,
          'Publication is not published',
        );
      }
      await writeActivityAudit(tx, {
        scope,
        actorUserId,
        action: 'activity.media.withdrawn',
        resourceType: 'activity_media',
        resourceId: publicationId,
        status: 'success',
        changes: { state: 'WITHDRAWN' },
      });
      return {
        media_publication_id: publicationId,
        state: 'WITHDRAWN' as const,
      };
    });
  }
}
