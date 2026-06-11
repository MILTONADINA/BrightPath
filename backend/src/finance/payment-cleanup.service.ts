import { Injectable } from '@nestjs/common';
import { PaymentCleanupCoreService } from './payment-cleanup-core.service';
import { PaymentProviderQueryService } from './payment-provider-query.service';

/**
 * Thin facade — delegates to PaymentCleanupCoreService (cron + DB logic)
 * and PaymentProviderQueryService (external provider HTTP calls).
 */
@Injectable()
export class PaymentCleanupService {
  constructor(
    private readonly core: PaymentCleanupCoreService,
    private readonly providerQuery: PaymentProviderQueryService,
  ) {}

  handleStalePendingPayments() {
    return this.core.handleStalePendingPayments();
  }

  // Delegated for backward compatibility (spec tests reach these via a cast on the service instance)
  queryProviderStatus(method: string | null, reference: string | null) {
    return this.providerQuery.queryProviderStatus(method, reference);
  }

  queryMpesaStatus(checkoutRequestId: string) {
    return this.providerQuery.queryMpesaStatus(checkoutRequestId);
  }

  queryMtnStatus(referenceId: string) {
    return this.providerQuery.queryMtnStatus(referenceId);
  }

  queryAirtelStatus(transactionId: string) {
    return this.providerQuery.queryAirtelStatus(transactionId);
  }
}
