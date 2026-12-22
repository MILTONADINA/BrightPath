import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { assertOfflineOperationAdmitted } from '../../offline/offline-boundaries.helper';
import {
  SERIALIZABLE,
  isUniqueViolation,
  recordNotFound,
  withRecordSchema,
} from '../record-boundary-common.helper';
import {
  publicationFromDraft,
  saveDeliveryDraft,
  type DeliveryDraftInput,
  type DeliveryPublicationInput,
} from './report-card-delivery-draft.helper';
import {
  REPORT_CARD_DELIVERY_APPROVERS,
  assertDeliveryScope,
  deliveryScope,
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
const DRAFTS_MIGRATION =
  '20261222125100_report_card_delivery_policy_drafts.sql';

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

  /** FR-045: saving a draft needs no approval; publishing it does. */
  async prepare(actor: DeliveryActor, input: DeliveryDraftInput, now: Date) {
    assertOfflineOperationAdmitted(
      isReportCardDeliveryLifecycleAdmitted(),
      'report-card.delivery.policy.draft',
    );
    assertDeliveryScope(actor);
    return withRecordSchema(DRAFTS_MIGRATION, () =>
      this.transaction((tx) => saveDeliveryDraft(tx, actor, input, now)),
    );
  }

  /** FR-045: content and preparer come from the stored draft, never the request. */
  async publishDraft(
    actor: DeliveryActor,
    input: DeliveryPublicationInput,
    now: Date,
  ) {
    assertOfflineOperationAdmitted(
      isReportCardDeliveryLifecycleAdmitted(),
      'report-card.delivery.policy.publish',
    );
    assertDeliveryScope(actor);
    const publication = await withRecordSchema(DRAFTS_MIGRATION, () =>
      publicationFromDraft(this.prisma, actor, input),
    );
    return this.publish(actor, publication, now);
  }

  /** FR-045: the evidence subject of an observation is the stored issuer. */
  async observe(
    actor: DeliveryActor,
    input: Omit<DeliveryObservationInput, 'subjectId'>,
    now: Date,
  ) {
    assertOfflineOperationAdmitted(
      isReportCardDeliveryLifecycleAdmitted(),
      'report-card.delivery.observation.record',
    );
    assertDeliveryScope(actor);
    const issue = await this.prisma.report_card_issues.findFirst({
      where: { ...deliveryScope(actor), id: input.issueId },
      select: { issued_by: true },
    });
    if (!issue) throw recordNotFound();
    return this.recordObservation(
      actor,
      { ...input, subjectId: issue.issued_by },
      now,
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
