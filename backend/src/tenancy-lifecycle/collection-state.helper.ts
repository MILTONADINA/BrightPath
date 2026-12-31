import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { CollectionEvidencePort } from './collection-evidence.port';

/** FR-007: the state new terms take; a charged offer needs collection evidence. */
export async function collectionState(
  evidence: CollectionEvidencePort,
  offer: { price_amount: Prisma.Decimal | null; currency: string },
  request: { tenantId: string; evidenceRef?: string },
): Promise<'active' | 'pending_evidence'> {
  if (offer.price_amount === null || !offer.price_amount.gt(0)) return 'active';
  const refused = (message: string) =>
    new DomainException(ErrorCode.ACTIVATION_EVIDENCE_REQUIRED, message);
  if (!request.evidenceRef) {
    throw refused('A charged offer needs a collection evidence reference');
  }
  const outcome = await evidence.verify({
    tenantId: request.tenantId,
    evidenceRef: request.evidenceRef,
    amount: offer.price_amount.toString(),
    currency: offer.currency,
  });
  if (outcome === 'refused') throw refused('Collection evidence was refused');
  return outcome === 'conclusive_paid' ? 'active' : 'pending_evidence';
}
