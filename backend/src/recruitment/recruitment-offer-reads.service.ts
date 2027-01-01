import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { findOfferIntentReplay } from './recruitment-offer-intent.helper';
import { projectOffer } from './recruitment-offer-model.helper';
import { reloadOffer } from './recruitment-offer-state.helper';
import type {
  ListRecruitmentOffersQueryDto,
  OfferIntentLookupQueryDto,
} from './recruitment-offer-reads.dto';
import { DEFAULT_RECRUITMENT_PAGE } from './recruitment-page.dto';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

/**
 * BPA-RECRUITMENT offer reads (features/feature-32-recruitment.md FR-003,
 * FR-004). Read-only. Reconciliation answers a client that lost a response: it
 * names the offer an earlier intent acted on and that offer's current state, so
 * the client never has to guess and never repeats the operation. Both reads are
 * scoped by tenant and school.
 */
@Injectable()
export class RecruitmentOfferReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async reconcile(
    actor: RequisitionActor,
    intentId: string,
    query: OfferIntentLookupQueryDto,
  ) {
    const offerId = await findOfferIntentReplay(
      this.prisma,
      actor.tenantId,
      intentId,
      query.operation,
    );
    if (!offerId) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'No outcome is recorded for this intent',
      );
    }
    const offer = await reloadOffer(this.prisma, actor, offerId);
    return {
      intent_id: intentId,
      operation: query.operation,
      offer: projectOffer(offer),
    };
  }

  async list(actor: RequisitionActor, query: ListRecruitmentOffersQueryDto) {
    const limit = Math.min(query.limit ?? DEFAULT_RECRUITMENT_PAGE, 100);
    const rows = await this.prisma.recruitment_offers.findMany({
      where: {
        tenant_id: actor.tenantId,
        ...(actor.scope.tenantWide
          ? {}
          : { organization_id: { in: actor.scope.organizationIds } }),
        ...(query.application_id
          ? { application_id: query.application_id }
          : {}),
        ...(query.state ? { state: query.state } : {}),
      },
      orderBy: [
        { application_id: 'asc' },
        { version_no: 'desc' },
        { id: 'asc' },
      ],
      take: limit + 1,
      ...callerCursorArgs(query.after, ['state']),
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map(projectOffer),
      pagination: 'LIVE_KEYSET' as const,
      has_more: rows.length > limit,
      next_after: rows.length > limit ? page[page.length - 1].id : null,
    };
  }
}
