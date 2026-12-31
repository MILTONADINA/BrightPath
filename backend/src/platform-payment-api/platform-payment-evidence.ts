import { Injectable } from '@nestjs/common';
import type {
  PlatformPaymentRecord,
  PlatformPaymentScope,
} from '../platform-payments/platform-payment-contract';
import { PlatformPaymentError } from '../platform-payments/platform-payment-helper';
import { PlatformPaymentComposition } from './platform-payment-composition';

/** Ids are compared as text in the journal, so both sides use one form. */
const canonical = (scope: PlatformPaymentScope): PlatformPaymentScope => ({
  tenantId: scope.tenantId.toLowerCase(),
  schoolId: scope.schoolId.toLowerCase(),
  paymentId: scope.paymentId.toLowerCase(),
});

/**
 * The payments side of self sign-up's evidence port. The caller passes a
 * server-derived tenant and school.
 */
@Injectable()
export class PlatformPaymentEvidence {
  constructor(private readonly composition: PlatformPaymentComposition) {}

  /** Null when no payment was reserved for the reference. */
  async reserved(
    scope: PlatformPaymentScope,
  ): Promise<{ provider: string; merchant: string } | null> {
    try {
      const row = await this.composition.ledger.get(canonical(scope));
      return { provider: row.provider, merchant: row.merchant };
    } catch (error) {
      if (
        error instanceof PlatformPaymentError &&
        error.code === 'PLATFORM_PAYMENT_NOT_FOUND'
      )
        return null;
      throw error;
    }
  }

  /** Asks the provider now; an unbound provider rejects. */
  reconcile(
    scope: PlatformPaymentScope,
    provider: string,
  ): Promise<PlatformPaymentRecord> {
    return this.composition.service.reconcile(canonical(scope), provider);
  }
}
