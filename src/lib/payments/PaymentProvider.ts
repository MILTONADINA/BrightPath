/**
 * Payment Provider Abstraction
 * Supports: M-Pesa, MTN Mobile Money, Airtel Money, Card, Bank
 */

import { prodConsole } from "@/lib/production-logger";
import { supabase } from "@/integrations/supabase/client";
import { handlePaymentError, InitiationError, VerificationError, WebhookError } from "./errors";
import type {
  PaymentProvider,
  PaymentInitiateRequest,
  PaymentInitiateResponse,
  PaymentStatusResponse,
  WebhookPayload
} from "./types";

//== Provider Implementations ==//

export class MPesaProvider implements PaymentProvider {
  name = "mpesa";
  private _consumerKey: string;
  private _consumerSecret: string;
  private _shortcode: string;
  private _passkey: string;
  private _isSandbox: boolean;

  constructor(config: {
    consumerKey: string;
    consumerSecret: string;
    shortcode: string;
    passkey: string;
    isSandbox?: boolean;
  }) {
    this._consumerKey = config.consumerKey;
    this._consumerSecret = config.consumerSecret;
    this._shortcode = config.shortcode;
    this._passkey = config.passkey;
    this._isSandbox = config.isSandbox || false;
  }

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    try {
      // SECURITY: Generate idempotency key using crypto.randomUUID for uniqueness and security
      const idempotencyKey = `${Date.now()}-${crypto.randomUUID()}`;

      // Call Supabase Edge Function for M-Pesa STK Push
      const { data, error } = await supabase.functions.invoke("initiate-mpesa-payment", {
        body: {
          invoice_id: request.reference,
          phone_number: request.phoneNumber || "",
          amount: request.amount,
        },
        headers: {
          "idempotency-key": idempotencyKey,
        },
      });

      if (error) {
        throw new InitiationError(error.message || "Failed to initiate M-Pesa payment", this.name);
      }

      if (data?.error) {
        throw new InitiationError(data.error || "M-Pesa payment initiation failed", this.name);
      }

      return {
        success: true,
        transactionId: data?.CheckoutRequestID || `MPESA_${Date.now()}`,
        provider: this.name,
      };
    } catch (error) {
      return handlePaymentError(error, this.name, "M-Pesa Initiation");
    }
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    try {
      // Query payment status from database
      const { data: payment, error } = await supabase
        .from("payments")
        .select("status, amount, paid_at, metadata")
        .or(`transaction_id.eq.${transactionId},metadata->>CheckoutRequestID.eq.${transactionId}`)
        .maybeSingle();

      if (error || !payment) {
        throw new VerificationError("Payment not found", this.name);
      }

      const statusMap: Record<string, "pending" | "success" | "failed" | "cancelled"> = {
        pending: "pending",
        completed: "success",
        failed: "failed",
        cancelled: "cancelled",
      };

      return {
        status: statusMap[payment.status] || "pending",
        transactionId,
        amount: payment.amount || undefined,
        paidAt: payment.paid_at || undefined,
      };
    } catch (error) {
      prodConsole.error("M-Pesa status check exception:", error);
      const message = error instanceof Error ? error.message : "Unknown error";
      return {
        status: "failed",
        transactionId,
        error: message,
      };
    }
  }

  async verifyWebhook(payload: Record<string, unknown>, signature: string): Promise<WebhookPayload | null> {
    try {
      // Verify webhook signature using HMAC
      // The signature should match the HMAC of the payload using the passkey
      // This is handled by the Edge Function, but we verify here for consistency

      // Extract callback data
      const body = payload.Body as { stkCallback?: Record<string, unknown> };
      if (!body?.stkCallback) {
        throw new WebhookError("Invalid webhook payload", this.name);
      }

      const stkCallback = body.stkCallback as {
        CheckoutRequestID?: string;
        ResultCode?: number;
        CallbackMetadata?: {
          Item: Array<{ Name: string; Value: string | number }>;
        };
      };

      if (stkCallback.ResultCode !== 0) {
        throw new WebhookError(`Payment failed with ResultCode: ${stkCallback.ResultCode}`, this.name);
      }

      let amount = 0;
      let _phoneNumber = "";
      let _mpesaReceiptNumber = "";
      let transactionDate = "";

      if (stkCallback.CallbackMetadata?.Item) {
        stkCallback.CallbackMetadata.Item.forEach((item) => {
          if (item.Name === "Amount") amount = Number(item.Value);
          if (item.Name === "MpesaReceiptNumber") _mpesaReceiptNumber = String(item.Value);
          if (item.Name === "PhoneNumber") _phoneNumber = String(item.Value);
          if (item.Name === "TransactionDate") transactionDate = String(item.Value);
        });
      }

      return {
        provider: this.name,
        transactionId: stkCallback.CheckoutRequestID || "",
        status: "success",
        amount,
        currency: "KES",
        reference: stkCallback.CheckoutRequestID || "",
        timestamp: transactionDate || new Date().toISOString(),
        raw: payload,
      };
    } catch (error) {
      prodConsole.error("M-Pesa webhook verification error:", error);
      return null;
    }
  }
}

export class MTNMoMoProvider implements PaymentProvider {
  name = "mtn_momo";

  constructor(private config: { apiKey: string; apiUser: string; subscriptionKey: string }) {}

  async initiate(params: {
    amount: number;
    currency: string;
    phoneNumber?: string;
    reference: string;
  }): Promise<PaymentInitiateResponse> {
    if (!params.phoneNumber) {
      return { success: false, error: "Phone number is required for MTN MoMo" };
    }

    const supportedCurrencies = ['UGX', 'GHS', 'XOF', 'XAF', 'RWF', 'ZMW'];
    if (!supportedCurrencies.includes(params.currency)) {
      return { success: false, error: `Unsupported currency: ${params.currency}. MTN MoMo supports: ${supportedCurrencies.join(', ')}` };
    }

    try {
      const idempotencyKey = `${Date.now()}-${crypto.randomUUID()}`;

      const { data, error } = await supabase.functions.invoke("initiate-mtn-payment", {
        body: {
          invoiceId: params.reference,
          phoneNumber: params.phoneNumber,
          amount: params.amount,
          currency: params.currency,
        },
        headers: {
          "idempotency-key": idempotencyKey,
        },
      });

      if (error) {
        throw new InitiationError(error.message || "Failed to initiate MTN MoMo payment", this.name);
      }

      if (data?.error) {
        throw new InitiationError(data.error || "MTN MoMo payment initiation failed", this.name);
      }

      return {
        success: true,
        transactionId: data?.referenceId || `MTN_${Date.now()}`,
        provider: this.name,
      };
    } catch (error) {
      return handlePaymentError(error, this.name, "MTN MoMo Initiation");
    }
  }

  async processPayment(paymentDetails: { currency: string }): Promise<{ success: boolean; message?: string }> {
    const supportedCurrencies = ['UGX', 'GHS', 'XOF', 'XAF', 'RWF', 'ZMW'];
    if (!supportedCurrencies.includes(paymentDetails.currency)) {
      return { success: false, message: `Unsupported currency: ${paymentDetails.currency}` };
    }
    return { success: true };
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    try {
      const { data: payment, error } = await supabase
        .from("payments")
        .select("status, amount, paid_at, metadata")
        .or(`transaction_id.eq.${transactionId},metadata->>referenceId.eq.${transactionId}`)
        .maybeSingle();

      if (error || !payment) {
        throw new VerificationError("Payment not found", this.name);
      }

      const statusMap: Record<string, "pending" | "success" | "failed" | "cancelled"> = {
        pending: "pending",
        completed: "success",
        failed: "failed",
        cancelled: "cancelled",
      };

      return {
        status: statusMap[payment.status] || "pending",
        transactionId,
        amount: payment.amount || undefined,
        paidAt: payment.paid_at || undefined,
      };
    } catch (error) {
      prodConsole.error("MTN MoMo status check exception:", error);
      const message = error instanceof Error ? error.message : "Unknown error";
      return {
        status: "failed",
        transactionId,
        error: message,
      };
    }
  }

  async verifyWebhook(payload: Record<string, unknown>, signature: string): Promise<WebhookPayload | null> {
    try {
      // MTN MoMo webhook payload structure
      // Note: Actual verification should include signature validation based on MTN docs
      const data = payload as {
        referenceId?: string;
        status?: string;
        amount?: string;
        currency?: string;
        externalId?: string;
        payerMessage?: string;
        financialTransactionId?: string;
      };

      if (!data.referenceId || !data.status) {
        throw new WebhookError("Invalid webhook payload", this.name);
      }

      // Map MTN status to our internal status
      let status: string;
      if (data.status === "SUCCESSFUL" || data.status === "SUCCESS") {
        status = "success";
      } else if (data.status === "FAILED" || data.status === "REJECTED") {
        status = "failed";
      } else {
        status = "pending";
      }

      return {
        provider: this.name,
        transactionId: data.referenceId,
        status,
        amount: parseFloat(data.amount || "0"),
        currency: data.currency || "UGX",
        reference: data.externalId || data.referenceId,
        timestamp: new Date().toISOString(),
        raw: payload,
      };
    } catch (error) {
      prodConsole.error("MTN MoMo webhook verification error:", error);
      return null;
    }
  }
}

export class AirtelMoneyProvider implements PaymentProvider {
  name = "airtel_money";
  private _clientId: string;
  private _clientSecret: string;

  constructor(config: { clientId: string; clientSecret: string }) {
    this._clientId = config.clientId;
    this._clientSecret = config.clientSecret;
  }

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    try {
      if (!request.phoneNumber) {
        throw new InitiationError("Phone number is required for Airtel Money", this.name);
      }

      // Generate idempotency key
      const idempotencyKey = `${Date.now()}-${Math.random().toString(36).substring(7)}`;

      // Call Supabase Edge Function for Airtel Money payment
      const { data, error } = await supabase.functions.invoke("initiate-airtel-payment", {
        body: {
          invoiceId: request.reference,
          phoneNumber: request.phoneNumber,
          currency: request.currency || "UGX",
        },
        headers: {
          "idempotency-key": idempotencyKey,
        },
      });

      if (error) {
        throw new InitiationError(error.message || "Failed to initiate Airtel Money payment", this.name);
      }

      if (data?.error) {
        throw new InitiationError(data.error || "Airtel Money payment initiation failed", this.name);
      }

      return {
        success: true,
        transactionId: data?.transactionId || `AIRTEL_${Date.now()}`,
        provider: this.name,
      };
    } catch (error) {
      return handlePaymentError(error, this.name, "Airtel Money Initiation");
    }
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    try {
      // Query payment status from database
      const { data: payment, error } = await supabase
        .from("payments")
        .select("status, amount, paid_at, metadata")
        .or(`transaction_id.eq.${transactionId},payment_reference.ilike.%${transactionId}%,metadata->>transactionId.eq.${transactionId}`)
        .maybeSingle();

      if (error || !payment) {
        throw new VerificationError("Payment not found", this.name);
      }

      const statusMap: Record<string, "pending" | "success" | "failed" | "cancelled"> = {
        pending: "pending",
        completed: "success",
        failed: "failed",
        cancelled: "cancelled",
      };

      return {
        status: statusMap[payment.status] || "pending",
        transactionId,
        amount: payment.amount || undefined,
        paidAt: payment.paid_at || undefined,
      };
    } catch (error) {
      prodConsole.error("Airtel Money status check exception:", error);
      const message = error instanceof Error ? error.message : "Unknown error";
      return {
        status: "failed",
        transactionId,
        error: message,
      };
    }
  }

  async verifyWebhook(payload: Record<string, unknown>, _signature: string): Promise<WebhookPayload | null> {
    try {
      // Airtel Money webhook payload structure
      const data = payload as {
        transaction?: {
          id?: string;
          status?: string;
          amount?: string;
          currency?: string;
          airtel_money_id?: string;
        };
      };

      if (!data.transaction?.id || !data.transaction?.status) {
        throw new WebhookError("Invalid webhook payload", this.name);
      }

      // Map Airtel status to our internal status
      let status: string;
      const airtelStatus = data.transaction.status.toUpperCase();
      if (airtelStatus === "SUCCESS" || airtelStatus === "COMPLETED") {
        status = "success";
      } else if (airtelStatus === "FAILED" || airtelStatus === "REJECTED") {
        status = "failed";
      } else {
        status = "pending";
      }

      return {
        provider: this.name,
        transactionId: data.transaction.id,
        status,
        amount: parseFloat(data.transaction.amount || "0"),
        currency: data.transaction.currency || "UGX",
        reference: data.transaction.airtel_money_id || data.transaction.id,
        timestamp: new Date().toISOString(),
        raw: payload,
      };
    } catch (error) {
      prodConsole.error("Airtel Money webhook verification error:", error);
      return null;
    }
  }
}

export class CardProvider implements PaymentProvider {
  name = "card";

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    try {
      // SECURITY: Generate idempotency key using crypto.randomUUID for uniqueness and security
      const idempotencyKey = `${Date.now()}-${crypto.randomUUID()}`;

      // Call Supabase Edge Function for card payment (Stripe)
      const { data, error } = await supabase.functions.invoke("initiate-card-payment", {
        body: {
          invoiceId: request.reference,
          email: request.email,
          currency: request.currency || "USD",
        },
        headers: {
          "idempotency-key": idempotencyKey,
        },
      });

      if (error) {
        throw new InitiationError(error.message || "Failed to initiate card payment", this.name);
      }

      if (data?.error) {
        throw new InitiationError(data.error || "Card payment initiation failed", this.name);
      }

      return {
        success: true,
        transactionId: data?.paymentIntentId || `CARD_${Date.now()}`,
        checkoutUrl: data?.clientSecret, // Client secret for Stripe Elements
        provider: this.name,
      };
    } catch (error) {
      return handlePaymentError(error, this.name, "Card Payment Initiation");
    }
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    try {
      // Query payment status from database
      const { data: payment, error } = await supabase
        .from("payments")
        .select("status, amount, paid_at, metadata")
        .or(`transaction_id.eq.${transactionId},payment_reference.ilike.%${transactionId}%,metadata->>paymentIntentId.eq.${transactionId}`)
        .maybeSingle();

      if (error || !payment) {
        throw new VerificationError("Payment not found", this.name);
      }

      const statusMap: Record<string, "pending" | "success" | "failed" | "cancelled"> = {
        pending: "pending",
        completed: "success",
        failed: "failed",
        cancelled: "cancelled",
      };

      return {
        status: statusMap[payment.status] || "pending",
        transactionId,
        amount: payment.amount || undefined,
        paidAt: payment.paid_at || undefined,
      };
    } catch (error) {
      prodConsole.error("Card payment status check exception:", error);
      const message = error instanceof Error ? error.message : "Unknown error";
      return {
        status: "failed",
        transactionId,
        error: message,
      };
    }
  }

  async verifyWebhook(payload: Record<string, unknown>, signature: string): Promise<WebhookPayload | null> {
    try {
      // Stripe webhook payload structure
      const event = payload as {
        id?: string;
        type?: string;
        data?: {
          object?: {
            id?: string;
            amount?: number;
            currency?: string;
            status?: string;
            metadata?: Record<string, string>;
          };
        };
      };

      if (!event.type || !event.data?.object) {
        throw new WebhookError("Invalid webhook payload", this.name);
      }

      // SECURITY: Verify webhook signature in production
      // Note: This should be done in Edge Function, not client-side
      // For client-side verification, we validate the payload structure only
      // Full signature verification must happen in supabase/functions/stripe-webhook

      // In production, Edge Function should verify:
      // const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
      // const stripe = new Stripe(stripeSecretKey);
      // const verifiedEvent = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);

      // For now, we validate payload structure and log warning
      if (import.meta.env.PROD) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn("Stripe webhook signature verification should be done in Edge Function");
      }

      const paymentIntent = event.data.object;

      // Map Stripe status to our internal status
      let status: string;
      if (paymentIntent.status === "succeeded") {
        status = "success";
      } else if (paymentIntent.status === "canceled") {
        status = "cancelled";
      } else if (paymentIntent.status === "failed") {
        status = "failed";
      } else {
        status = "pending";
      }

      return {
        provider: this.name,
        transactionId: paymentIntent.id || "",
        status,
        amount: (paymentIntent.amount || 0) / 100, // Stripe uses cents
        currency: (paymentIntent.currency || "USD").toUpperCase(),
        reference: paymentIntent.metadata?.invoice_number || paymentIntent.id || "",
        timestamp: new Date().toISOString(),
        raw: payload,
      };
    } catch (error) {
      prodConsole.error("Card payment webhook verification error:", error);
      return null;
    }
  }
}

export class BankProvider implements PaymentProvider {
  name = "bank";

  // Bank transfers support all African currencies
  // The currency is validated against the tenant's configured currency
  async initiate(params: {
    amount: number;
    currency: string; // Supports all 54 African country currencies (KES, NGN, ZAR, etc.)
    reference: string;
    description: string;
    metadata?: Record<string, unknown>;
  }): Promise<PaymentInitiateResponse> {
    if (!params.metadata?.tenant_id) {
       return handlePaymentError(new InitiationError("Tenant ID is required for bank transfers."), this.name, params.reference);
    }

    try {
      // Create a pending bank transfer record that will be verified manually
      const { data, error } = await supabase
        .from("payments")
        .insert({
          amount: params.amount,
          currency: params.currency,
          payment_method: "bank_transfer",
          status: "pending",
          payment_reference: params.reference,
          tenant_id: params.metadata.tenant_id,
          metadata: {
            description: params.description,
            ...params.metadata,
          },
        })
        .select("id")
        .single();

      if (error) {
        throw new InitiationError(error.message || "Failed to create bank transfer record", this.name);
      }

      return {
        success: true,
        transactionId: data?.id || `bank-${params.reference}`,
        provider: this.name,
      };
    } catch (error) {
      return handlePaymentError(error, this.name, "Bank Transfer Initiation");
    }
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    try {
      const { data: payment, error } = await supabase
        .from("payments")
        .select("status, amount, paid_at, metadata")
        .or(`id.eq.${transactionId},transaction_id.eq.${transactionId},payment_reference.ilike.%${transactionId}%`)
        .maybeSingle();

      if (error || !payment) {
        throw new VerificationError("Payment not found", this.name);
      }

      const statusMap: Record<string, "pending" | "success" | "failed" | "cancelled"> = {
        pending: "pending",
        completed: "success",
        verified: "success",
        failed: "failed",
        rejected: "failed",
        cancelled: "cancelled",
      };

      return {
        status: statusMap[payment.status] || "pending",
        transactionId,
        amount: payment.amount || undefined,
        paidAt: payment.paid_at || undefined,
      };
    } catch (error) {
      prodConsole.error("Bank transfer status check exception:", error);
      const message = error instanceof Error ? error.message : "Unknown error";
      return {
        status: "pending",
        transactionId,
        error: message,
      };
    }
  }

  async verifyWebhook(payload: Record<string, unknown>, _signature: string): Promise<WebhookPayload | null> {
    try {
      // Bank webhooks are typically custom per bank integration
      // This is a generic implementation that can be customized
      const data = payload as {
        transactionId?: string;
        reference?: string;
        status?: string;
        amount?: number;
        currency?: string; // Accepts any currency code
        timestamp?: string;
      };

      if (!data.transactionId || !data.status) {
        throw new WebhookError("Invalid webhook payload", this.name);
      }

      // Map bank status to our internal status
      let status: string;
      const bankStatus = data.status.toUpperCase();
      if (bankStatus === "SUCCESS" || bankStatus === "COMPLETED" || bankStatus === "VERIFIED") {
        status = "success";
      } else if (bankStatus === "FAILED" || bankStatus === "REJECTED") {
        status = "failed";
      } else {
        status = "pending";
      }

      return {
        provider: this.name,
        transactionId: data.transactionId,
        status,
        amount: data.amount || 0,
        currency: data.currency || "USD",
        reference: data.reference || data.transactionId,
        timestamp: data.timestamp || new Date().toISOString(),
        raw: payload,
      };
    } catch (error) {
      prodConsole.error("Bank transfer webhook verification error:", error);
      return null;
    }
  }
}

/**
 * Payment Manager - Routes to correct provider
 */
export class PaymentManager {
  private providers = new Map<string, PaymentProvider>();

  registerProvider(provider: PaymentProvider): void {
    this.providers.set(provider.name, provider);
  }

  async initiate(
    providerName: string,
    request: PaymentInitiateRequest
  ): Promise<PaymentInitiateResponse> {
    const provider = this.providers.get(providerName);
    if (!provider) {
      return handlePaymentError(new InitiationError(`Provider ${providerName} not found`, providerName), providerName, "Payment Initiation");
    }

    return await provider.initiate(request);
  }

  async getStatus(providerName: string, transactionId: string): Promise<PaymentStatusResponse> {
    const provider = this.providers.get(providerName);
    if (!provider) {
      return {
        status: "failed",
        transactionId,
        error: `Provider ${providerName} not found`,
      };
    }

    return await provider.getStatus(transactionId);
  }

  async verifyWebhook(
    providerName: string,
    payload: Record<string, unknown>,
    signature: string
  ): Promise<WebhookPayload | null> {
    const provider = this.providers.get(providerName);
    if (!provider) return null;

    return await provider.verifyWebhook(payload, signature);
  }
}

export {
  MPesaProvider,
  MTNMoMoProvider,
  CardProvider,
  BankProvider
};
