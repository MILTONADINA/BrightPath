import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ApprovedPriceReader } from '../platform-pricing/approved-price.reader';
import { PrismaService } from '../prisma/prisma.service';
import { pricedRegion } from './signup-price-list-terms.helper';
import type { SignupSchoolOfferDto } from './signup-school-offer.dto';

interface OwnedOffer {
  school_id: string;
  country_code: string;
  trial_days: number;
  terms_ref: string;
}

const notPermitted = () =>
  new ForbiddenException({
    code: 'SCHOOL_OFFER_NOT_PERMITTED',
    message: 'SCHOOL_OFFER_NOT_PERMITTED',
  });

/**
 * A school's own offer, for its owner of record only: the founder the sign-up
 * policy authorized, while that grant is live. Role labels are not read.
 */
@Injectable()
export class SignupSchoolOfferService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly prices: ApprovedPriceReader,
  ) {}

  async read(
    tenantId: string | null | undefined,
    principalId: string,
  ): Promise<SignupSchoolOfferDto> {
    if (!tenantId) throw notPermitted();
    const rows = await this.prisma.$queryRaw<OwnedOffer[]>(Prisma.sql`
      SELECT a.school_id::text AS school_id, t.country_code, o.trial_days, o.terms_ref
      FROM public.school_signup_founder_authorizations a
      JOIN public.access_grants g ON g.id = a.grant_id AND g.tenant_id = a.tenant_id
      JOIN public.tenants t ON t.id = a.tenant_id
      JOIN public.school_trial_lifecycle l ON l.tenant_id = a.tenant_id AND l.school_id = a.school_id
      JOIN public.commercial_offers o ON o.id = (l.policy->>'offerId')::uuid AND o.tenant_id = a.tenant_id
      WHERE a.tenant_id = ${tenantId}::uuid AND a.founder_subject = ${principalId}::uuid
        AND g.principal_id = a.founder_subject AND g.status = 'ACTIVE'
        AND g.effective_from <= now() AND (g.effective_to IS NULL OR g.effective_to > now())
        AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
          WHERE r.grant_id = g.id AND r.tenant_id = a.tenant_id)`);
    const own = rows.length === 1 ? rows[0] : null;
    if (!own) throw notPermitted();
    const approved = await this.prices.require();
    const region = pricedRegion(approved, own.country_code);
    if (!region)
      throw new DomainException(
        ErrorCode.OFFER_UNAVAILABLE,
        'No approved price covers this school',
        { reason: 'country_unpriced' },
      );
    const price = approved.price_list.prices[region];
    return {
      school_ref: own.school_id,
      trial_days: own.trial_days,
      trial_terms_ref: own.terms_ref,
      price: {
        region,
        currency: price.currency,
        period: price.period,
        unit_minor: price.unit_minor,
        minimum_minor: price.minimum_minor,
        price_list_version_id: approved.price_list.id,
        region_map_version_id: approved.region_map.id,
      },
    };
  }
}
