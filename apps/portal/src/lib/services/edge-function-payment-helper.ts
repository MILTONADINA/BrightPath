export interface SubscriptionInvoiceData {
  planInstanceId: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
}

export interface MpesaPaymentData {
  invoiceId: string;
  phoneNumber: string;
}

export interface BankTransferData {
  subscriptionId: string;
  amount: string;
  currency: string;
  userBankName: string;
  userAccountName: string;
  userAccountNumber: string;
}

export interface StripePaymentIntentData {
  invoiceId?: string;
  description?: string;
  invoice_id?: string;
  customer_email?: string;
  metadata?: Record<string, string>;
}

interface InvokeEdgeFunction {
  <T = unknown>(
    functionName: string,
    body?: object,
    options?: { headers?: Record<string, string> },
  ): Promise<T>;
}

/**
 * Keep payment wire contracts together while the public edge-function service
 * remains the stable import surface. Amounts are either server-owned or exact
 * decimal strings; the portal never sends an IEEE-754 invoice charge.
 */
export function createEdgeFunctionPaymentClient(invoke: InvokeEdgeFunction) {
  return {
    generateSubscriptionInvoice(data: SubscriptionInvoiceData) {
      return invoke<{ invoice: { id: string } }>(
        'generate-subscription-invoice',
        data,
      );
    },

    initiateMpesaPayment(data: MpesaPaymentData, idempotencyKey?: string) {
      return invoke<{ CheckoutRequestID: string }>(
        'initiate-mpesa-payment',
        {
          invoice_id: data.invoiceId,
          phone_number: data.phoneNumber,
        },
        {
          headers: idempotencyKey
            ? { 'idempotency-key': idempotencyKey }
            : undefined,
        },
      );
    },

    processBankTransfer(data: BankTransferData, idempotencyKey?: string) {
      return invoke<{
        success: boolean;
        transferRequest: { reference_number: string };
      }>('process-bank-transfer', data, {
        headers: idempotencyKey
          ? { 'idempotency-key': idempotencyKey }
          : undefined,
      });
    },

    createStripePaymentIntent(data: StripePaymentIntentData) {
      const invoiceId = data.invoice_id ?? data.invoiceId;
      if (!invoiceId) throw new Error('Invoice id is required');
      const metadata = data.description
        ? { ...data.metadata, description: data.description }
        : data.metadata;

      // Mirrors the deployed create-stripe-payment-intent snake_case contract.
      return invoke<{
        client_secret: string;
        payment_intent_id: string;
        success: boolean;
      }>('create-stripe-payment-intent', {
        invoice_id: invoiceId,
        customer_email: data.customer_email,
        metadata,
      });
    },
  };
}
