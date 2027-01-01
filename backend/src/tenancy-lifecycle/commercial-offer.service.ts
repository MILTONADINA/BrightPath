import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TenancyLifecycleCreateOfferDto,
  TenancyLifecycleListOffersQueryDto,
} from './dto/commercial-offer.dto';
import {
  CommercialOfferRow,
  isOfferLive,
  offerTermsDigest,
} from './commercial-offer-terms.helper';
import {
  isUniqueViolation,
  lifecycleRequestDigest,
  replayOrRefuse,
} from './tenancy-lifecycle-intent.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';
import { publishedPlanId } from './published-plan.helper';

export type TenantOfferView =
  | { status: 'unavailable' }
  | {
      status: 'available';
      offers: Array<{ offer: CommercialOfferRow; terms_digest: string }>;
    };

/**
 * BP-SAAS-CATALOG-001 (feature 36 FR-008, FR-009). The catalogue is a closed
 * PLATFORM_CATALOGUE control-plane table: offers are drafted by one operator
 * and approved by a different one (O-36-6), immutable once approved, and a
 * tenant sees only live offers addressed to it, or "unavailable". There is no
 * default, free or invented plan.
 */
@Injectable()
export class CommercialOfferService {
  constructor(private readonly prisma: PrismaService) {}

  async createDraft(actorUserId: string, dto: TenancyLifecycleCreateOfferDto) {
    if (
      new Date(dto.valid_to).getTime() <= new Date(dto.valid_from).getTime()
    ) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'valid_to must be after valid_from',
      );
    }
    const endsAt = dto.entitlement_ends_at
      ? new Date(dto.entitlement_ends_at)
      : null;
    if (endsAt && endsAt.getTime() <= new Date(dto.valid_from).getTime()) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'entitlement_ends_at must be after valid_from',
      );
    }
    if (
      (dto.trial_days === undefined) !==
      (dto.trial_conversion === undefined)
    ) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'trial_days and trial_conversion are approved together or not at all',
      );
    }
    const { intent_id, ...terms } = dto;
    const digest = lifecycleRequestDigest('SAAS_OFFER_CREATE', terms);
    const replay = replayOrRefuse(
      await this.prisma.commercial_offers.findUnique({ where: { intent_id } }),
      digest,
    );
    if (replay) return replay;
    return this.prisma.$transaction(async (tx) => {
      if (!(await publishedPlanId(tx, dto.plan_code))) {
        throw new DomainException(
          ErrorCode.OFFER_UNAVAILABLE,
          'The offer must name a published plan',
          { reason: 'no_published_plan' },
        );
      }
      const latest = await tx.commercial_offers.findFirst({
        where: { offer_key: dto.offer_key },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      try {
        return await tx.commercial_offers.create({
          data: {
            ...terms,
            entitlements: terms.entitlements as Prisma.InputJsonValue,
            price_amount: new Prisma.Decimal(terms.price_amount),
            tax_rate: new Prisma.Decimal(terms.tax_rate),
            trial_days: terms.trial_days ?? null,
            trial_conversion: terms.trial_conversion ?? null,
            valid_from: new Date(terms.valid_from),
            valid_to: new Date(terms.valid_to),
            entitlement_ends_at: endsAt,
            version: (latest?.version ?? 0) + 1,
            state: 'draft',
            authored_by: actorUserId,
            intent_id,
            request_digest: digest,
          },
        });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        throw new DomainException(
          ErrorCode.OFFER_APPROVAL_CONFLICT,
          'A concurrent draft took this offer version; retry',
        );
      }
    });
  }

  async approve(actorUserId: string, offerId: string, now = new Date()) {
    const offer = await this.prisma.commercial_offers.findUnique({
      where: { id: offerId },
    });
    if (!offer) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Offer not found',
      );
    }
    if (offer.state === 'approved' && offer.approved_by === actorUserId) {
      return offer; // replay of the same approval
    }
    if (offer.authored_by === actorUserId) {
      throw new DomainException(
        ErrorCode.OFFER_APPROVAL_CONFLICT,
        'The approver must differ from the author',
      );
    }
    const won = await this.prisma.commercial_offers.updateMany({
      where: { id: offerId, state: 'draft', authored_by: { not: actorUserId } },
      data: { state: 'approved', approved_by: actorUserId, approved_at: now },
    });
    if (won.count !== 1) {
      throw new DomainException(
        ErrorCode.OFFER_APPROVAL_CONFLICT,
        'Only a draft offer can be approved',
        { state: offer.state },
      );
    }
    return this.prisma.commercial_offers.findUniqueOrThrow({
      where: { id: offerId },
    });
  }

  async listForOperator(query: TenancyLifecycleListOffersQueryDto) {
    const take = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.commercial_offers.findMany({
      orderBy: { id: 'asc' },
      take: take + 1,
      ...callerCursorArgs(query.cursor),
    });
    const page = rows.slice(0, take);
    return {
      items: page,
      next_cursor: rows.length > take ? page[page.length - 1].id : null,
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  /** FR-009: tenant view; absence of a live, addressed offer is "unavailable". */
  async offersForTenant(
    tenantId: string,
    now = new Date(),
  ): Promise<TenantOfferView> {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { country_code: true, currency: true },
    });
    if (!tenant) return { status: 'unavailable' };
    const candidates = await this.prisma.commercial_offers.findMany({
      where: {
        eligible_tenant_id: tenantId,
        cohort: null,
        state: 'approved',
        country_code: tenant.country_code,
        currency: tenant.currency,
        price_amount: { not: null },
        valid_from: { lte: now },
        valid_to: { gt: now },
      },
      orderBy: [{ offer_key: 'asc' }, { version: 'desc' }],
      take: 100,
    });
    const latestPerKey = candidates.filter(
      (o, i) =>
        isOfferLive(o, now) &&
        (i === 0 || candidates[i - 1].offer_key !== o.offer_key),
    );
    if (latestPerKey.length === 0) return { status: 'unavailable' };
    return {
      status: 'available',
      offers: latestPerKey.map((offer) => ({
        offer,
        terms_digest: offerTermsDigest(offer),
      })),
    };
  }
}
