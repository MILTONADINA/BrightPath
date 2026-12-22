import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { assertOfflineOperationAdmitted } from '../../offline/offline-boundaries.helper';
import {
  SERIALIZABLE,
  isUniqueViolation,
  withRecordSchema,
} from '../record-boundary-common.helper';
import {
  REPORT_CARD_DELIVERY_APPROVERS,
  authorizeDeliveryDecision,
  deliveryRefusal,
  validateDeliveryObservation,
  isReportCardDeliveryLifecycleAdmitted,
  type DeliveryActor,
  type DeliveryObservationInput,
  type DeliveryPolicyInput,
  type ReportCardDeliveryApprovers,
} from './report-card-delivery-governance.helper';
import { publishDeliveryPolicy } from './report-card-delivery-policy.helper';
import { writeDeliveryObservation } from './report-card-delivery-write.helper';

const MIGRATION = '20261222125000_report_card_delivery_policy_versions.sql';

@Injectable()
export class ReportCardDeliveryLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REPORT_CARD_DELIVERY_APPROVERS)
    private readonly approvers: ReportCardDeliveryApprovers,
  ) {}

  async publish(actor: DeliveryActor, input: DeliveryPolicyInput, now: Date) {
    assertOfflineOperationAdmitted(
      isReportCardDeliveryLifecycleAdmitted(),
      'report-card.delivery.policy.publish',
    );
    await authorizeDeliveryDecision(actor, input, this.approvers);
    return withRecordSchema(MIGRATION, () =>
      this.transaction((tx) => publishDeliveryPolicy(tx, actor, input, now)),
    );
  }

  async recordObservation(
    actor: DeliveryActor,
    input: DeliveryObservationInput,
    now: Date,
  ) {
    assertOfflineOperationAdmitted(
      isReportCardDeliveryLifecycleAdmitted(),
      'report-card.delivery.observation.record',
    );
    await authorizeDeliveryDecision(actor, input, this.approvers);
    validateDeliveryObservation(input);
    if (!Number.isFinite(now.getTime()))
      deliveryRefusal(
        'REPORT_CARD.DELIVERY.CLOCK_INVALID',
        'A server observation time is required.',
        422,
      );
    return withRecordSchema(MIGRATION, () =>
      this.transaction((tx) => writeDeliveryObservation(tx, actor, input, now)),
    );
  }

  private async transaction<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(work, SERIALIZABLE);
    } catch (error) {
      if (isUniqueViolation(error)) {
        // The winner is loaded and its digest verified under fresh authorization on retry.
        deliveryRefusal(
          'REPORT_CARD.DELIVERY.RETRY',
          'A concurrent decision committed. Retry the same intent.',
        );
      }
      if (error instanceof Error && 'code' in error && error.code === 'P2034') {
        deliveryRefusal(
          'REPORT_CARD.DELIVERY.RETRY',
          'A concurrent decision changed the snapshot. Retry the same intent.',
        );
      }
      throw error;
    }
  }
}
