import { Injectable } from '@nestjs/common';
import { callerCursorArgs } from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { acceptanceEvidenceWhere } from './recruitment-acceptance-evidence.helper';
import { reloadApplication } from './recruitment-application-write.helper';
import { reloadOffer } from './recruitment-offer-state.helper';
import {
  DEFAULT_RECRUITMENT_PAGE,
  type RecruitmentPageQueryDto,
} from './recruitment-page.dto';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

/**
 * The stored records a recruitment act picks from (features/feature-32-recruitment.md,
 * PROVISIONAL): an application's decisions and an offer's acceptance evidence.
 * Read only, tenant and school scoped, keyset, at most 100.
 */
@Injectable()
export class RecruitmentEvidenceReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async decisions(
    actor: RequisitionActor,
    applicationId: string,
    query: RecruitmentPageQueryDto,
  ) {
    const application = await reloadApplication(
      this.prisma,
      actor,
      applicationId,
    );
    const limit = limitOf(query);
    const rows = await this.prisma.recruitment_decisions.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: application.organization_id,
        application_id: application.id,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      ...callerCursorArgs(query.after),
    });
    return pageOf(rows, limit, (row) => ({
      id: row.id,
      application_id: row.application_id,
      outcome: row.outcome,
      criteria_revision: row.criteria_revision,
      recorded_at: row.recorded_at.toISOString(),
    }));
  }

  async acceptanceEvidence(
    actor: RequisitionActor,
    offerId: string,
    query: RecruitmentPageQueryDto,
  ) {
    const offer = await reloadOffer(this.prisma, actor, offerId);
    const limit = limitOf(query);
    const rows = await this.prisma.recruitment_offer_deliveries.findMany({
      where: acceptanceEvidenceWhere(offer),
      orderBy: { id: 'asc' },
      take: limit + 1,
      ...callerCursorArgs(query.after),
    });
    return pageOf(rows, limit, (row) => ({
      id: row.id,
      channel: row.channel,
      state: row.state,
      receipt_id: row.receipt_id,
      recorded_at: row.recorded_at.toISOString(),
    }));
  }
}

const limitOf = (query: RecruitmentPageQueryDto) =>
  Math.min(query.limit ?? DEFAULT_RECRUITMENT_PAGE, 100);

function pageOf<R extends { id: string }, V>(
  rows: R[],
  limit: number,
  project: (row: R) => V,
) {
  const page = rows.slice(0, limit);
  return {
    data: page.map(project),
    pagination: 'LIVE_KEYSET' as const,
    has_more: rows.length > limit,
    next_after: rows.length > limit ? page[page.length - 1].id : null,
  };
}
