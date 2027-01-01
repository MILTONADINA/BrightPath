import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { mixesCurrencies } from './offer-currency.helper';
import {
  CommercialOfferRow,
  evaluateOfferAsTerms,
} from './commercial-offer-terms.helper';

/**
 * Read the presented offer, the tenant's country/currency and the latest
 * approved version of the offer key, then evaluate the offer as terms. Any
 * refusal is OFFER_UNAVAILABLE with the closed reason class only.
 */
export async function requireOfferAsTerms(
  tx: Prisma.TransactionClient,
  tenantId: string,
  presented: { offer_id: string; offer_version: number; terms_digest: string },
  now: Date,
): Promise<CommercialOfferRow> {
  const tenant = await tx.tenants.findUnique({
    where: { id: tenantId },
    select: { country_code: true, currency: true },
  });
  if (!tenant) {
    throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
  }
  const offer = await tx.commercial_offers.findUnique({
    where: { id: presented.offer_id, eligible_tenant_id: tenantId },
  });
  const latest = offer
    ? await tx.commercial_offers.findFirst({
        where: {
          offer_key: offer.offer_key,
          eligible_tenant_id: tenantId,
          state: 'approved',
        },
        orderBy: { version: 'desc' },
        select: { version: true },
      })
    : null;
  const verdict = evaluateOfferAsTerms(offer, {
    tenantId,
    countryCode: tenant.country_code,
    currency: tenant.currency,
    now,
    latestApprovedVersion: latest?.version ?? null,
    presented,
  });
  if (!verdict.ok) {
    throw new DomainException(
      ErrorCode.OFFER_UNAVAILABLE,
      'No approved offer is available as terms for this tenant',
      { reason: verdict.reason },
    );
  }
  // The catalogue may have changed since the approval.
  if (await mixesCurrencies(tx, verdict.offer)) {
    throw new DomainException(
      ErrorCode.OFFER_UNAVAILABLE,
      'No approved offer is available as terms for this tenant',
      { reason: 'mixed_currency' },
    );
  }
  return verdict.offer;
}
