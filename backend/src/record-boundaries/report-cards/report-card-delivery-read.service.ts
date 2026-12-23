import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertOfflineOperationAdmitted } from '../../offline/offline-boundaries.helper';
import { withRecordSchema } from '../record-boundary-common.helper';
import {
  deliveryOwnSchoolActor,
  deliveryRecordActor,
  type DeliveryCaller,
} from './report-card-delivery-actor.helper';
import {
  deliveryScope,
  isReportCardDeliveryLifecycleAdmitted,
} from './report-card-delivery-governance.helper';

const MIGRATION = '20261222125000_report_card_delivery_policy_versions.sql';

const DRAFTS_MIGRATION =
  '20261222125100_report_card_delivery_policy_drafts.sql';

/** FR-046: the delivery lists, scoped to one school and paginated. */
@Injectable()
export class ReportCardDeliveryReadService {
  constructor(private readonly prisma: PrismaService) {}

  async policyDrafts(caller: DeliveryCaller, page: number, size: number) {
    this.admit('report-card.delivery.policy.draft.list');
    const where = deliveryScope(
      await deliveryOwnSchoolActor(this.prisma, caller),
    );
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

  async policyVersions(caller: DeliveryCaller, page: number, size: number) {
    this.admit('report-card.delivery.policy.list');
    const where = deliveryScope(
      await deliveryOwnSchoolActor(this.prisma, caller),
    );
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
    caller: DeliveryCaller,
    issueId: string,
    page: number,
    size: number,
  ) {
    this.admit('report-card.delivery.observation.list');
    const issue = await this.prisma.report_card_issues.findFirst({
      where: { tenant_id: caller.tenantId, id: issueId },
      select: { id: true, organization_id: true },
    });
    const { actor, record } = deliveryRecordActor(caller, issue);
    const where = { ...deliveryScope(actor), issue_id: record.id };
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

  private admit(operation: string): void {
    assertOfflineOperationAdmitted(
      isReportCardDeliveryLifecycleAdmitted(),
      operation,
    );
  }
}
