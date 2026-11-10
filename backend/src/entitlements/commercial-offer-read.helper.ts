import { PrismaService } from '../prisma/prisma.service';
import { TenantOfferAvailabilityDto } from './dto/tenant-offer-availability.dto';
import {
  TenantOfferScope,
  isOfferEligible,
} from './commercial-offer-eligibility';

const OFFER_PAGE_LIMIT = 100;

/**
 * FR-008/FR-009 (BP-SAAS-CATALOG-001): the tenant's approved, eligible offers.
 * The tenant scope (country, currency) is read from the tenant row; the
 * cohort is not modelled on tenants yet, so a tenant without one has no
 * eligible offer and the read is `unavailable` without touching the offer
 * catalogue. Every candidate is re-checked by offerRefusal, so the query
 * filter is a narrowing, never the only gate.
 */
export async function readTenantCommercialOffers(
  prisma: Pick<PrismaService, 'tenants' | 'commercial_offers'>,
  tenantId: string,
  now: Date,
  cohort: string | null = null,
): Promise<TenantOfferAvailabilityDto> {
  const unavailable: TenantOfferAvailabilityDto = {
    state: 'unavailable',
    offers: [],
  };
  if (cohort === null) return unavailable;

  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { country_code: true, currency: true },
  });
  if (!tenant) return unavailable;

  const scope: TenantOfferScope = {
    country_code: tenant.country_code,
    currency: tenant.currency,
    cohort,
  };
  const candidates = await prisma.commercial_offers.findMany({
    where: {
      approved_at: { not: null },
      valid_from: { lte: now },
      valid_to: { gt: now },
      country_code: scope.country_code,
      currency: scope.currency,
      cohort,
    },
    orderBy: [{ valid_from: 'desc' }, { id: 'asc' }],
    take: OFFER_PAGE_LIMIT,
  });

  const eligible = candidates.filter((offer) =>
    isOfferEligible(offer, scope, now),
  );
  if (eligible.length === 0) return unavailable;
  return {
    state: 'available',
    offers: eligible.map((offer) => ({
      id: offer.id,
      plan_id: offer.plan_id,
      version: offer.version,
      country_code: offer.country_code,
      currency: offer.currency,
      price_minor: offer.price_minor,
      tax_code: offer.tax_code,
      cohort: offer.cohort,
      valid_from: offer.valid_from,
      valid_to: offer.valid_to,
    })),
  };
}
