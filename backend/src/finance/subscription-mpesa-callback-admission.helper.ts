/**
 * Whether an admitted NestJS callback contract exists for subscription M-Pesa
 * collection.
 *
 * An STK push is only half a collection: Daraja reports the outcome to the
 * CallBackURL. The legacy target was the `mpesa-webhook` Edge Function, which
 * decision O-55-6 (features 55, 73, 76: DECIDED) says is never deployed; feature
 * 55 says "each provider path is rebuilt under FR-001..FR-005 only when a profile
 * admits it" and "Provider contracts for any payment or SMS provider are OPEN and
 * a separate profile". No such contract exists, so the default here admits
 * nothing and SubscriptionMpesaPaymentService refuses every initiation with its
 * existing PROVIDER_NOT_CONFIGURED answer before Daraja is contacted and before
 * a pending subscription_payments row is reserved. This port does not define
 * the callback contract; a provider feature that does replaces the binding.
 */
export interface MpesaSubscriptionCallbackAdmission {
  /** True only while an admitted NestJS callback contract receives the outcome. */
  admitsCallback(): boolean;
}

export const MPESA_SUBSCRIPTION_CALLBACK_ADMISSION = Symbol(
  'MPESA_SUBSCRIPTION_CALLBACK_ADMISSION',
);

/** The default: no NestJS callback contract is admitted for this provider. */
export class NoAdmittedMpesaSubscriptionCallback implements MpesaSubscriptionCallbackAdmission {
  admitsCallback(): boolean {
    return false;
  }
}
