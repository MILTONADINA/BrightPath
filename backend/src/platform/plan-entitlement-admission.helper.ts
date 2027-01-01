import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { beforeAnyWrite } from '../common/errors/no-effect.helper';
import type {
  OperatorGrantPriceListAuthority,
  PriceListCapability,
} from '../platform-pricing/price-list-authority';

export interface PlanWriter {
  actor: string;
  sessionId?: string | null;
  capability: PriceListCapability;
}

/**
 * J111: the grant and this session's second factor, read in the writing
 * transaction after its locks. A refusal rolls the transaction back.
 */
export async function requireStillAdmitted(
  tx: Prisma.TransactionClient,
  authority: OperatorGrantPriceListAuthority,
  by: PlanWriter,
) {
  try {
    await authority.assert(by.actor, by.capability, tx);
  } catch (error) {
    throw beforeAnyWrite(error as Error);
  }
  const proof = await loadSessionAssurance(tx, by.actor, by.sessionId ?? null);
  if (!proof.elevation || !proof.hasVerifiedFactor)
    throw beforeAnyWrite(new ForbiddenException('MFA_REQUIRED'));
}
