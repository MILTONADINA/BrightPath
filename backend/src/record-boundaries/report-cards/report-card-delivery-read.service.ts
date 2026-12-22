import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertOfflineOperationAdmitted } from '../../offline/offline-boundaries.helper';
import {
  recordNotFound,
  withRecordSchema,
} from '../record-boundary-common.helper';
import {
  assertDeliveryScope,
  deliveryScope,
  isReportCardDeliveryLifecycleAdmitted,
  type DeliveryActor,
} from './report-card-delivery-governance.helper';

const MIGRATION = '20261222125000_report_card_delivery_policy_versions.sql';

const DRAFTS_MIGRATION =
  '20261222125100_report_card_delivery_policy_drafts.sql';

/** FR-046: the delivery lists, scoped to one school and paginated. */
@Injectable()
export class ReportCardDeliveryReadService {
  constructor(private readonly prisma: PrismaService) {}

  async policyDrafts(actor: DeliveryActor, page: number, size: number) {
    this.admit(actor, 'report-card.delivery.policy.draft.list');
    const where = deliveryScope(actor);
    return withRecordSchema(DRAFTS_MIGRATION, async () => {
      const [rows, total] = await Promise.all([
        this.prisma.report_card_delivery_policy_drafts.findMany({
          where,
          orderBy: { prepared_at: 'desc' },
          skip: (page - 1) * size,
          take: size,
        }),
        this.prisma.report_card_delivery_policy_drafts.count({ where }),
      ]);
      return { rows, total };
    });
  }

  async policyVersions(actor: DeliveryActor, page: number, size: number) {
    this.admit(actor, 'report-card.delivery.policy.list');
    const where = deliveryScope(actor);
    return withRecordSchema(MIGRATION, async () => {
      const [rows, total] = await Promise.all([
        this.prisma.report_card_delivery_policy_versions.findMany({
          where,
          orderBy: { version_no: 'desc' },
          skip: (page - 1) * size,
          take: size,
        }),
        this.prisma.report_card_delivery_policy_versions.count({ where }),
      ]);
      return { rows, total };
    });
  }

  async observations(
    actor: DeliveryActor,
    issueId: string,
    page: number,
    size: number,
  ) {
    this.admit(actor, 'report-card.delivery.observation.list');
    const scope = deliveryScope(actor);
    const issue = await this.prisma.report_card_issues.findFirst({
      where: { ...scope, id: issueId },
      select: { id: true },
    });
    if (!issue) throw recordNotFound();
    const where = { ...scope, issue_id: issue.id };
    const [rows, total] = await Promise.all([
      this.prisma.report_card_issue_deliveries.findMany({
        where,
        orderBy: { recorded_at: 'desc' },
        skip: (page - 1) * size,
        take: size,
      }),
      this.prisma.report_card_issue_deliveries.count({ where }),
    ]);
    return { rows, total };
  }

  private admit(actor: DeliveryActor, operation: string): void {
    assertOfflineOperationAdmitted(
      isReportCardDeliveryLifecycleAdmitted(),
      operation,
    );
    assertDeliveryScope(actor);
  }
}
