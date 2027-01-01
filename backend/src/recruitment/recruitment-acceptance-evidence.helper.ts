import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { OfferRow } from './recruitment-offer-model.helper';

type EvidenceOffer = Pick<OfferRow, 'id' | 'organization_id' | 'tenant_id'>;

/**
 * features/feature-32-recruitment.md (PROVISIONAL): the only stored record an
 * offer has that can stand as evidence is a notification delivered with its
 * provider receipt.
 */
export const acceptanceEvidenceWhere = (offer: EvidenceOffer) => ({
  tenant_id: offer.tenant_id,
  organization_id: offer.organization_id,
  offer_id: offer.id,
  state: 'delivered',
  receipt_id: { not: null },
});

/** The named record is a delivered delivery of exactly this offer. */
export async function assertAcceptanceEvidence(
  tx: Prisma.TransactionClient,
  offer: EvidenceOffer,
  reference: string | null,
): Promise<void> {
  const row =
    reference &&
    (await tx.recruitment_offer_deliveries.findFirst({
      where: { ...acceptanceEvidenceWhere(offer), id: reference },
      select: { id: true },
    }));
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Acceptance evidence not found for this offer',
    );
  }
}
