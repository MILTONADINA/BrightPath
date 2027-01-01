import { Injectable } from '@nestjs/common';
import { normalizeMpesaSubscriptionPhone } from '../finance/subscription-mpesa-provider.helper';
import type { PlatformPaymentScope } from '../platform-payments/platform-payment-contract';
import { PlatformPaymentError } from '../platform-payments/platform-payment-helper';
import { settlePaid } from '../platform-payments/platform-payment-settlement';
import type { PlatformSchoolReach } from './platform-payment-api.ports';
import { PlatformPaymentComposition } from './platform-payment-composition';
import {
  mappingRefusals,
  platformPaymentRefusal,
  refusedBeforeWrite,
} from './platform-payment-refusal.helper';
import { providerFor, statusView } from './platform-payment-view.helper';

/**
 * A school paying the platform. The tenant is the principal's, the school is
 * the one the server-held quote names among the caller's paying schools.
 */
@Injectable()
export class PlatformPaymentSchoolService {
  constructor(private readonly composition: PlatformPaymentComposition) {}

  private async locate(reach: PlatformSchoolReach, paymentId: string) {
    const quote = await this.composition.stores.reads.schoolQuote(
      reach,
      paymentId,
    );
    if (!quote) throw refusedBeforeWrite('PLATFORM_PAYMENT_NOT_FOUND');
    const scope: PlatformPaymentScope = {
      tenantId: reach.tenantId,
      schoolId: quote.schoolId,
      paymentId,
    };
    return { quote, scope };
  }

  /** Null while nothing was reserved; a paid row is offered to settlement. */
  private async row(scope: PlatformPaymentScope) {
    try {
      const row = await this.composition.ledger.get(scope);
      return await settlePaid(this.composition.settlement, row);
    } catch (error) {
      if (
        error instanceof PlatformPaymentError &&
        error.code === 'PLATFORM_PAYMENT_NOT_FOUND'
      )
        return null;
      throw error;
    }
  }

  private available(providerId: string): boolean {
    try {
      this.composition.service.requireProvider(providerId);
      return true;
    } catch (error) {
      if (error instanceof PlatformPaymentError) return false;
      throw error;
    }
  }

  private requireProvider(providerId: string): void {
    try {
      this.composition.service.requireProvider(providerId);
    } catch (error) {
      if (error instanceof PlatformPaymentError)
        throw refusedBeforeWrite(error.code);
      throw error;
    }
  }

  async start(reach: PlatformSchoolReach, paymentId: string, phone?: string) {
    const { quote, scope } = await this.locate(reach, paymentId);
    const providerId = providerFor(quote.country);
    this.requireProvider(providerId);
    if (
      providerId === 'mpesa' &&
      !/^254[17][0-9]{8}$/.test(normalizeMpesaSubscriptionPhone(phone ?? ''))
    )
      throw refusedBeforeWrite('PLATFORM_PAYMENT_PHONE_INVALID');
    // A repeat answers the payment the provider already has: once it is paid
    // or given up, the reservation is no longer payable and would answer 404.
    const known = await mappingRefusals(() => this.row(scope));
    const row =
      known && (known.binding || known.released)
        ? known
        : await mappingRefusals(() =>
            this.composition.service.collect(scope, providerId, phone),
          );
    return statusView(
      paymentId,
      quote,
      row,
      this.now(),
      this.available(providerFor(quote.country)),
    );
  }

  async bills(reach: PlatformSchoolReach) {
    const bills = await this.composition.stores.billing.bills(reach);
    return {
      items: bills.map((bill) => ({
        school_id: bill.schoolId,
        school_name: bill.schoolName,
        invoice_id: bill.invoiceId,
        invoice_number: bill.invoiceNumber,
        due_date: bill.dueDate,
        currency: bill.currency,
        due_minor: bill.dueMinor,
        payment_id: bill.paymentId,
      })),
    };
  }

  /** The quote a school then pays; reserving and pricing are the server's. */
  async publishQuote(
    reach: PlatformSchoolReach,
    schoolId: string,
    invoiceId: string,
  ) {
    const paymentId = await mappingRefusals(() =>
      this.composition.stores.billing.publishQuote(reach, schoolId, invoiceId),
    );
    if (!paymentId) throw refusedBeforeWrite('PLATFORM_PAYMENT_NOT_FOUND');
    return this.status(reach, paymentId);
  }

  async status(reach: PlatformSchoolReach, paymentId: string) {
    const { quote, scope } = await this.locate(reach, paymentId);
    const row = await mappingRefusals(() => this.row(scope));
    return statusView(
      paymentId,
      quote,
      row,
      this.now(),
      this.available(providerFor(quote.country)),
    );
  }

  /** The secret is served here only, and is never stored or journalled. */
  async cardCheckout(reach: PlatformSchoolReach, paymentId: string) {
    const { quote, scope } = await this.locate(reach, paymentId);
    if (providerFor(quote.country) !== 'stripe')
      throw platformPaymentRefusal('PLATFORM_PAYMENT_PROVIDER_MISMATCH');
    this.requireProvider('stripe');
    const checkout = this.composition.bound.cardCheckout;
    if (!checkout) throw refusedBeforeWrite('PROVIDER_NOT_CONFIGURED');
    const row = await mappingRefusals(() => this.row(scope));
    if (!row?.binding || row.status !== 'pending')
      throw platformPaymentRefusal('PLATFORM_PAYMENT_NOT_PAYABLE');
    return mappingRefusals(() => checkout.checkout(scope));
  }

  private now() {
    return this.composition.bound.runtime.now();
  }
}
