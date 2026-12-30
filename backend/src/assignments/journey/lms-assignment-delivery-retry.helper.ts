import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { LMS_JOURNEY_CAPABILITY } from '../../common/capabilities/lms-assignment-journey.capabilities';
import {
  assertJourneyStaffAuthority,
  journeyNotFound,
  resolveJourneyAssignment,
} from '../lms-assignment-journey.helper';
import {
  type JourneyDeliveryState,
  type JourneyExternalChannel,
  LMS_JOURNEY_ENABLED_EXTERNAL_CHANNELS,
  LMS_JOURNEY_NOTIFICATION_ADAPTER,
  type LmsJourneyNotificationAdapter,
  deliveryEffectKey,
  dispatchExternalDelivery,
} from './lms-assignment-notification.helper';
import { journeyAuditInTx } from './lms-assignment-journey-audit.helper';
import type {
  LmsAssignmentJourneyDeliveryRetryResultDto,
  LmsAssignmentJourneyRetryDeliveryDto,
} from '../dto/lms-assignment-journey.dto';

/** Channel list override for a sandbox proof only; production binds nothing (O-64-2). */
export const LMS_JOURNEY_RETRY_CHANNELS = Symbol('LMS_JOURNEY_RETRY_CHANNELS');

/** Only an unfinished external effect may be re-armed; an accepted or delivered one never. */
export const LMS_JOURNEY_RETRYABLE_DELIVERY_STATES: readonly string[] = [
  'PENDING',
  'INDETERMINATE',
  'FAILED',
];

/**
 * True only when the effect is unfinished AND its channel is enabled in the active profile.
 * O-64-2 keeps every external channel disabled, so this answers false today and the portal
 * keeps the retry button disabled. In-app delivery commits with the publication and is never
 * retried here.
 */
export function isDeliveryRetryAvailable(
  channel: string,
  state: string,
  enabled: readonly JourneyExternalChannel[] = LMS_JOURNEY_ENABLED_EXTERNAL_CHANNELS,
): boolean {
  return (
    LMS_JOURNEY_RETRYABLE_DELIVERY_STATES.includes(state) &&
    (enabled as readonly string[]).includes(channel)
  );
}

function notRetryable(): DomainException {
  return new DomainException(
    ErrorCode.LMS_ASSIGNMENT_DELIVERY_NOT_RETRYABLE,
    'This delivery cannot be retried.',
  );
}

/**
 * FR-003 delivery retry. A retry re-arms one existing PENDING/INDETERMINATE/FAILED external
 * effect under its existing (publication version, recipient, channel) key. It never
 * republishes, never creates an effect and never changes the publication.
 *
 * Deny by default: no provider, purpose, consent or budget is enabled in any release profile
 * and no notification adapter is bound, so the dispatch branch answers
 * LMS.ASSIGNMENT.DELIVERY_DISPATCH_DISABLED and leaves the state unchanged (open question).
 */
@Injectable()
export class LmsAssignmentDeliveryRetry {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(LMS_JOURNEY_NOTIFICATION_ADAPTER)
    private readonly adapter?: LmsJourneyNotificationAdapter,
    @Optional()
    @Inject(LMS_JOURNEY_RETRY_CHANNELS)
    private readonly enabledChannels: readonly JourneyExternalChannel[] = LMS_JOURNEY_ENABLED_EXTERNAL_CHANNELS,
  ) {}

  async retry(
    tenantId: string,
    actorId: string,
    ids: { assignmentId: string; publicationId: string; deliveryId: string },
    dto: LmsAssignmentJourneyRetryDeliveryDto,
  ): Promise<LmsAssignmentJourneyDeliveryRetryResultDto> {
    const scope = await resolveJourneyAssignment(
      this.prisma,
      tenantId,
      ids.assignmentId,
    );
    await assertJourneyStaffAuthority(
      this.prisma,
      scope,
      actorId,
      LMS_JOURNEY_CAPABILITY.PUBLISH,
    );
    const where = {
      tenant_id: tenantId,
      organization_id: scope.organizationId,
    };
    const publication = await this.prisma.assignment_publications.findFirst({
      where: {
        ...where,
        id: ids.publicationId,
        assignment_id: ids.assignmentId,
      },
      select: { id: true },
    });
    if (!publication) throw journeyNotFound();
    const delivery = await this.prisma.assignment_deliveries.findFirst({
      where: { ...where, id: ids.deliveryId, publication_id: publication.id },
      select: {
        id: true,
        recipient_principal_id: true,
        channel: true,
        state: true,
        idempotency_key: true,
      },
    });
    if (!delivery) throw journeyNotFound();
    const expectedKey = deliveryEffectKey(
      publication.id,
      delivery.recipient_principal_id,
      delivery.channel,
    );
    if (
      delivery.channel === 'IN_APP' ||
      delivery.idempotency_key !== expectedKey ||
      !LMS_JOURNEY_RETRYABLE_DELIVERY_STATES.includes(delivery.state)
    ) {
      throw notRetryable();
    }
    if (
      !this.adapter ||
      !isDeliveryRetryAvailable(
        delivery.channel,
        delivery.state,
        this.enabledChannels,
      )
    ) {
      throw new DomainException(
        ErrorCode.LMS_ASSIGNMENT_DELIVERY_DISPATCH_DISABLED,
        'Delivery through this channel is not enabled in the active release. Nothing was changed.',
      );
    }
    const ref = {
      tenantId,
      organizationId: scope.organizationId,
      publicationId: publication.id,
    };
    const rearmed = await this.prisma.$transaction(async (tx) => {
      const moved = await tx.assignment_deliveries.updateMany({
        where: {
          ...where,
          id: delivery.id,
          publication_id: publication.id,
          idempotency_key: expectedKey,
          state: { in: [...LMS_JOURNEY_RETRYABLE_DELIVERY_STATES] },
        },
        data: { state: 'PENDING', updated_at: new Date() },
      });
      if (moved.count === 1) {
        await journeyAuditInTx(tx, {
          tenantId,
          organizationId: scope.organizationId,
          actorId,
          action: 'LMS_ASSIGNMENT_RETRY_DELIVERY',
          resourceType: 'assignment_delivery',
          resourceId: delivery.id,
          changes: {
            from_state: delivery.state,
            to_state: 'PENDING',
            intent_id: dto.intent_id,
          },
        });
      }
      return moved.count === 1;
    });
    if (!rearmed) return this.currentState(where, delivery.id, publication.id);
    const state: JourneyDeliveryState = await dispatchExternalDelivery(
      this.prisma,
      this.adapter,
      ref,
      {
        id: delivery.id,
        recipient_principal_id: delivery.recipient_principal_id,
        channel: delivery.channel as JourneyExternalChannel,
        idempotency_key: delivery.idempotency_key,
      },
    );
    return { deliveryId: delivery.id, state };
  }

  /** A concurrent retry or provider event moved the row first: report it, change nothing. */
  private async currentState(
    where: { tenant_id: string; organization_id: string },
    deliveryId: string,
    publicationId: string,
  ): Promise<LmsAssignmentJourneyDeliveryRetryResultDto> {
    const row = await this.prisma.assignment_deliveries.findFirst({
      where: { ...where, id: deliveryId, publication_id: publicationId },
      select: { id: true, state: true },
    });
    if (!row) throw journeyNotFound();
    return { deliveryId: row.id, state: row.state };
  }
}
