import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CommercialOfferRow,
  evaluateOfferAsTerms,
  offerTermsDigest,
} from './commercial-offer-terms.helper';
import { activationEntitlementEnd } from './subscription-entitlement.helper';

/** At most 100 choices per read (INV-AUTHZ-046 bounded reference list). */
export const ACTIVATION_OFFER_LIMIT = 100;

/** The fields of one offer an activating operator needs to present it as terms. */
export type ActivationOfferChoice = Omit<
  CommercialOfferRow,
  'intent_id' | 'request_digest' | 'created_at'
> & { terms_digest: string };

export interface ActivationOfferChoices {
  items: ActivationOfferChoice[];
  pagination: 'STATIC_BOUNDED';
  /** True when more approved versions exist than one read returns. */
  truncated: boolean;
}

function choice(offer: CommercialOfferRow): ActivationOfferChoice {
  const { intent_id: _i, request_digest: _d, created_at: _c, ...terms } = offer;
  return { ...terms, terms_digest: offerTermsDigest(offer) };
}

/**
 * BP-SAAS-ACTIVATE-001 supporting read (INV-AUTHZ-046): the reference choices
 * the activation input needs, for the one tenant in the path. An offer is a
 * choice exactly when POST /platform/tenants/:tenantId/subscriptions would
 * accept it unaltered (`evaluateOfferAsTerms`, the activation's own rule):
 * approved, the newest approved version of its key, inside its window,
 * addressed to this tenant (explicit tenant predicate; offers carry no school),
 * no cohort, the tenant's country and currency, priced, and carrying a future
 * entitlement end (`activationEntitlementEnd`, deny by default). This is not the
 * BP-SAAS-CATALOG-001 catalogue: drafts, retired, expired, superseded and
 * other tenants' offers are never returned, and nothing is written.
 */
@Injectable()
export class ActivationOffersService {
  constructor(private readonly prisma: PrismaService) {}

  listForActivation(
    tenantId: string,
    limit = ACTIVATION_OFFER_LIMIT,
    now = new Date(),
  ): Promise<ActivationOfferChoices> {
    return this.choices(
      tenantId,
      limit,
      now,
      (o) => activationEntitlementEnd(o, now).ok,
    );
  }

  /** FR-008b AC3: the same rows, kept when a trial start would take them. */
  listForTrial(
    tenantId: string,
    limit = ACTIVATION_OFFER_LIMIT,
    now = new Date(),
  ): Promise<ActivationOfferChoices> {
    return this.choices(
      tenantId,
      limit,
      now,
      (o) => Boolean(o.trial_days) && o.trial_conversion !== null,
    );
  }

  private async choices(
    tenantId: string,
    limit: number,
    now: Date,
    keep: (offer: CommercialOfferRow) => boolean,
  ): Promise<ActivationOfferChoices> {
    const take = Math.min(Math.max(limit, 1), ACTIVATION_OFFER_LIMIT);
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { country_code: true, currency: true },
    });
    if (!tenant) {
      throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
    }
    // Every approved version addressed to this tenant, newest first per key,
    // so "superseded" is decided against the same rows activation reads.
    const rows = await this.prisma.commercial_offers.findMany({
      where: { eligible_tenant_id: tenantId, state: 'approved' },
      orderBy: [{ offer_key: 'asc' }, { version: 'desc' }, { id: 'asc' }],
      take: take + 1,
    });
    const page = rows.slice(0, take);
    const items = page
      .filter((o, i) => i === 0 || page[i - 1].offer_key !== o.offer_key)
      .filter(
        (o) =>
          evaluateOfferAsTerms(o, {
            tenantId,
            countryCode: tenant.country_code,
            currency: tenant.currency,
            now,
            latestApprovedVersion: o.version,
            presented: {
              offer_version: o.version,
              terms_digest: offerTermsDigest(o),
            },
          }).ok && keep(o),
      )
      .map(choice);
    return {
      items,
      pagination: 'STATIC_BOUNDED' as const,
      truncated: rows.length > take,
    };
  }
}
