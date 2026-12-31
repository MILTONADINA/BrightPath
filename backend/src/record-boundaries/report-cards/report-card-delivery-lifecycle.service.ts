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
  deliveryOwnSchoolActor,
  deliveryRecordActor,
  type DeliveryCaller,
} from './report-card-delivery-actor.helper';
import {
  publicationFromDraft,
  saveDeliveryDraft,
  type DeliveryDraftInput,
  type DeliveryPublicationInput,
} from './report-card-delivery-draft.helper';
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

const MIGRATION = '20261229224900_report_card_delivery_policy_versions.sql';
const DRAFTS_MIGRATION =
  '20261229225000_report_card_delivery_policy_drafts.sql';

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
  async prepare(caller: DeliveryCaller, input: DeliveryDraftInput, now: Date) {
    assertOfflineOperationAdmitted(
      isReportCardDeliveryLifecycleAdmitted(),
      'report-card.delivery.policy.draft',
    );
    const actor = await deliveryOwnSchoolActor(this.prisma, caller);
    return withRecordSchema(DRAFTS_MIGRATION, () =>
      this.transaction((tx) => saveDeliveryDraft(tx, actor, input, now)),
    );
  }

  /** FR-045: content and preparer come from the stored draft, never the request. */
  async publishDraft(
    caller: DeliveryCaller,
    input: DeliveryPublicationInput,
    now: Date,
  ) {
    assertOfflineOperationAdmitted(
      isReportCardDeliveryLifecycleAdmitted(),
      'report-card.delivery.policy.publish',
    );
    const { actor, publication } = await withRecordSchema(
      DRAFTS_MIGRATION,
      async () => {
        const draft =
          await this.prisma.report_card_delivery_policy_drafts.findFirst({
            where: { tenant_id: caller.tenantId, id: input.draftId },
            select: { organization_id: true },
          });
        const { actor } = deliveryRecordActor(caller, draft);
        return {
          actor,
          publication: await publicationFromDraft(this.prisma, actor, input),
        };
      },
    );
    return this.publish(actor, publication, now);
  }

  /** FR-045/FR-046: the stored issue names the school and the issuer. */
  async observe(
    caller: DeliveryCaller,
    input: Omit<DeliveryObservationInput, 'subjectId'>,
    now: Date,
  ) {
    assertOfflineOperationAdmitted(
      isReportCardDeliveryLifecycleAdmitted(),
      'report-card.delivery.observation.record',
    );
    const issue = await this.prisma.report_card_issues.findFirst({
      where: { tenant_id: caller.tenantId, id: input.issueId },
      select: { organization_id: true, issued_by: true },
    });
    const { actor, record } = deliveryRecordActor(caller, issue);
    return this.recordObservation(
      actor,
      { ...input, subjectId: record.issued_by },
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
