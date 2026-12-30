import { BadRequestException, Injectable } from '@nestjs/common';
import {
  pageByField,
  type PageQuery,
} from '../../common/security-content/governed-record.helper';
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

const MIGRATION = '20261229224900_report_card_delivery_policy_versions.sql';

const DRAFTS_MIGRATION =
  '20261229225000_report_card_delivery_policy_drafts.sql';

/** A cursor that is not a row of the caller's scope answers like no cursor. */
function unknownCursor(): never {
  throw new BadRequestException('Invalid pagination cursor');
}

/** FR-046: the delivery lists, scoped to one school, as live keyset pages. */
@Injectable()
export class ReportCardDeliveryReadService {
  constructor(private readonly prisma: PrismaService) {}

  async policyDrafts(caller: DeliveryCaller, query: PageQuery) {
    this.admit('report-card.delivery.policy.draft.list');
    const where = deliveryScope(
      await deliveryOwnSchoolActor(this.prisma, caller),
    );
    return withRecordSchema(DRAFTS_MIGRATION, () =>
      pageByField(
        query,
        'prepared_at',
        async (id) =>
          (await this.prisma.report_card_delivery_policy_drafts.findFirst({
            where: { ...where, id },
          })) ?? unknownCursor(),
        (after, orderBy, take) =>
          this.prisma.report_card_delivery_policy_drafts.findMany({
            where: { ...where, ...after },
            orderBy,
            take,
          }),
      ),
    );
  }

  async policyVersions(caller: DeliveryCaller, query: PageQuery) {
    this.admit('report-card.delivery.policy.list');
    const where = deliveryScope(
      await deliveryOwnSchoolActor(this.prisma, caller),
    );
    return withRecordSchema(MIGRATION, () =>
      pageByField(
        query,
        'version_no',
        async (id) =>
          (await this.prisma.report_card_delivery_policy_versions.findFirst({
            where: { ...where, id },
          })) ?? unknownCursor(),
        (after, orderBy, take) =>
          this.prisma.report_card_delivery_policy_versions.findMany({
            where: { ...where, ...after },
            orderBy,
            take,
          }),
      ),
    );
  }

  async observations(
    caller: DeliveryCaller,
    issueId: string,
    query: PageQuery,
  ) {
    this.admit('report-card.delivery.observation.list');
    const issue = await this.prisma.report_card_issues.findFirst({
      where: { tenant_id: caller.tenantId, id: issueId },
      select: { id: true, organization_id: true },
    });
    const { actor, record } = deliveryRecordActor(caller, issue);
    const where = { ...deliveryScope(actor), issue_id: record.id };
    return pageByField(
      query,
      'recorded_at',
      async (id) =>
        (await this.prisma.report_card_issue_deliveries.findFirst({
          where: { ...where, id },
        })) ?? unknownCursor(),
      (after, orderBy, take) =>
        this.prisma.report_card_issue_deliveries.findMany({
          where: { ...where, ...after },
          orderBy,
          take,
        }),
    );
  }

  private admit(operation: string): void {
    assertOfflineOperationAdmitted(
      isReportCardDeliveryLifecycleAdmitted(),
      operation,
    );
  }
}
