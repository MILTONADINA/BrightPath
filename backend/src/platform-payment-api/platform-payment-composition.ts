import { Inject, Injectable } from '@nestjs/common';
import { PlatformPaymentSettlementBinding } from '../platform-payment-settlement/platform-payment-settlement.binding';
import { PlatformPaymentJournalLedger } from '../platform-payments/platform-payment-ledger';
import { PlatformPaymentService } from '../platform-payments/platform-payment.service';
import {
  PLATFORM_PAYMENT_BINDING,
  PLATFORM_PAYMENT_STORES,
  type PlatformPaymentProviderBinding,
  type PlatformPaymentProviders,
  type PlatformPaymentStores,
} from './platform-payment-api.ports';

/** One place that puts the stores, the bound provider and settlement together. */
@Injectable()
export class PlatformPaymentComposition {
  readonly bound: PlatformPaymentProviders;
  readonly ledger: PlatformPaymentJournalLedger;
  readonly service: PlatformPaymentService;

  constructor(
    @Inject(PLATFORM_PAYMENT_STORES) readonly stores: PlatformPaymentStores,
    @Inject(PLATFORM_PAYMENT_BINDING) binding: PlatformPaymentProviderBinding,
    readonly settlement: PlatformPaymentSettlementBinding,
  ) {
    this.bound = binding(stores);
    this.ledger = new PlatformPaymentJournalLedger(
      stores.journal,
      this.bound.runtime,
    );
    this.service = new PlatformPaymentService(
      this.bound.runtime,
      this.bound.providers,
      stores.quotes,
      this.ledger,
      this.bound.mpesaCallbacks,
      settlement,
    );
  }
}
