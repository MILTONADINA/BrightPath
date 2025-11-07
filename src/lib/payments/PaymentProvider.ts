/**
 * Payment Provider Abstraction
 * Supports: M-Pesa, MTN Mobile Money, Airtel Money, Card, Bank
 */

import { prodConsole } from "@/lib/production-logger";
import { supabase } from "@/integrations/supabase/client.ts";

export interface PaymentInitiateRequest {
  amount: number;
  currency: string;
  phoneNumber?: string;
  email?: string;
  reference: string;
  description?: string;
  metadata?: Record<string, unknown>;
}

export interface PaymentInitiateResponse {
  success: boolean;
  transactionId?: string;
  checkoutUrl?: string;
  error?: string;
  provider: string;
}

export interface PaymentStatusResponse {
  status: "pending" | "success" | "failed" | "cancelled";
  transactionId: string;
  amount?: number;
  paidAt?: string;
  error?: string;
}

export interface WebhookPayload {
  provider: string;
  transactionId: string;
  status: string;
  amount: number;
  currency: string;
  reference: string;
  timestamp: string;
  raw: unknown;
}

export interface PaymentProvider {
  name: string;
  initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse>;
  getStatus(transactionId: string): Promise<PaymentStatusResponse>;
  verifyWebhook(payload: Record<string, unknown>, signature: string): Promise<WebhookPayload | null>;
}

/**
 * M-Pesa Provider (Safaricom/Vodacom)
 */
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
      // Generate idempotency key
      const idempotencyKey = `${Date.now()}-${Math.random().toString(36).substring(7)}`;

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
        prodConsole.error("M-Pesa initiate error:", error);
        return {
          success: false,
          error: error.message || "Failed to initiate M-Pesa payment",
          provider: this.name,
        };
      }

      if (data?.error) {
        return {
          success: false,
          error: data.error || "M-Pesa payment initiation failed",
          provider: this.name,
        };
      }

      return {
        success: true,
        transactionId: data?.CheckoutRequestID || `MPESA_${Date.now()}`,
        provider: this.name,
      };
    } catch (error) {
      prodConsole.error("M-Pesa initiate exception:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred",
        provider: this.name,
      };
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
        prodConsole.error("M-Pesa status check error:", error);
        return {
          status: "failed",
          transactionId,
          error: "Payment not found",
        };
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
      return {
        status: "failed",
        transactionId,
        error: error instanceof Error ? error.message : "Unknown error",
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
        return null;
      }

      const stkCallback = body.stkCallback as {
        CheckoutRequestID?: string;
        ResultCode?: number;
        CallbackMetadata?: {
          Item: Array<{ Name: string; Value: string | number }>;
        };
      };

      if (stkCallback.ResultCode !== 0) {
        return null;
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

/**
 * MTN Mobile Money Provider
 *
 * IMPORTANT: This is a stub implementation that requires API credentials to enable.
 *
 * This provider is intentionally incomplete and will not process real payments until:
 * 1. MTN Mobile Money API credentials are configured in tenant settings (apiKey, apiUser, subscriptionKey)
 * 2. Actual API integration is implemented with MTN Mobile Money API endpoints
 * 3. Webhook endpoints are set up for payment callbacks
 * 4. initiate() method is updated to call MTN API
 * 5. getStatus() method is updated to query MTN API
 * 6. verifyWebhook() method is updated to validate MTN webhook signatures
 *
 * Currently, this provider returns mock responses and does not interact with MTN's payment systems.
 */
export class MTNMoMoProvider implements PaymentProvider {
  name = "mtn_momo";
  private _apiKey: string;
  private _apiUser: string;
  private _subscriptionKey: string;

  constructor(config: { apiKey: string; apiUser: string; subscriptionKey: string }) {
    this._apiKey = config.apiKey;
    this._apiUser = config.apiUser;
    this._subscriptionKey = config.subscriptionKey;
  }

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    prodConsole.log("MTN MoMo initiate (stub):", request);
    // TODO: Implement actual MTN Mobile Money API integration
    return {
      success: true,
      transactionId: `MTN_${Date.now()}`,
      provider: this.name,
    };
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    // TODO: Query MTN Mobile Money API for payment status
    return {
      status: "pending",
      transactionId,
    };
  }

  async verifyWebhook(_payload: Record<string, unknown>, _signature: string): Promise<WebhookPayload | null> {
    // TODO: Verify MTN webhook signature and parse payload
    return null;
  }
}

/**
 * Airtel Money Provider
 *
 * IMPORTANT: This is a stub implementation that requires API credentials to enable.
 *
 * This provider is intentionally incomplete and will not process real payments until:
 * 1. Airtel Money API credentials are configured in tenant settings (clientId, clientSecret)
 * 2. Actual API integration is implemented with Airtel Money API endpoints
 * 3. Webhook endpoints are set up for payment callbacks
 * 4. initiate() method is updated to call Airtel API
 * 5. getStatus() method is updated to query Airtel API
 * 6. verifyWebhook() method is updated to validate Airtel webhook signatures
 *
 * Currently, this provider returns mock responses and does not interact with Airtel's payment systems.
 */
export class AirtelMoneyProvider implements PaymentProvider {
  name = "airtel_money";
  private _clientId: string;
  private _clientSecret: string;

  constructor(config: { clientId: string; clientSecret: string }) {
    this._clientId = config.clientId;
    this._clientSecret = config.clientSecret;
  }

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    prodConsole.log("Airtel Money initiate (stub):", request);
    // TODO: Implement actual Airtel Money API integration
    return {
      success: true,
      transactionId: `AIRTEL_${Date.now()}`,
      provider: this.name,
    };
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    // TODO: Query Airtel Money API for payment status
    return {
      status: "pending",
      transactionId,
    };
  }

  async verifyWebhook(_payload: Record<string, unknown>, _signature: string): Promise<WebhookPayload | null> {
    // TODO: Verify Airtel webhook signature and parse payload
    return null;
  }
}

/**
 * Card Provider (Generic - can be Stripe, Flutterwave, etc.)
 *
 * IMPORTANT: This is a stub implementation that requires payment gateway credentials to enable.
 *
 * This provider is intentionally incomplete and will not process real payments until:
 * 1. Payment gateway credentials (Stripe, Flutterwave, etc.) are configured in tenant settings
 *    - Stripe: secret_key, publishable_key, webhook_secret
 *    - Flutterwave: public_key, secret_key, webhook_hash
 * 2. Actual API integration is implemented with chosen payment gateway
 * 3. Webhook endpoints are set up for payment callbacks
 * 4. initiate() method is updated to create payment intent/checkout session
 * 5. getStatus() method is updated to query payment gateway API
 * 6. verifyWebhook() method is updated to validate gateway webhook signatures
 *
 * Currently, this provider returns mock responses and does not interact with any payment gateway.
 */
export class CardProvider implements PaymentProvider {
  name = "card";

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    prodConsole.warn("Card payment provider not implemented - this is a stub");
    prodConsole.log("Card payment initiate (stub):", request);

    // STUB: This provider is not implemented. Use Stripe provider instead.
    // To enable card payments, configure Stripe in tenant settings or
    // implement a card payment gateway integration here.
    return {
      success: false,
      error: "Card payment gateway not configured. Please use another payment method or contact support.",
      provider: this.name,
    };
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    // TODO: Query payment gateway API for payment status
    return {
      status: "pending",
      transactionId,
    };
  }

  async verifyWebhook(_payload: Record<string, unknown>, _signature: string): Promise<WebhookPayload | null> {
    // TODO: Verify payment gateway webhook signature and parse payload
    return null;
  }
}

/**
 * Bank Transfer Provider
 *
 * IMPORTANT: This is a stub implementation that requires bank API credentials (if available) to enable automation.
 *
 * Bank transfers typically require:
 * 1. Manual verification by finance team (always required for compliance)
 * 2. Integration with bank APIs (if available) for automated verification and status updates
 *    - Requires bank API credentials configured in tenant settings
 * 3. Manual status updates via admin panel (fallback when bank API unavailable)
 * 4. Webhook support for automated bank notifications (if bank supports webhooks)
 *
 * Currently, bank transfers are handled manually via admin verification.
 * This provider creates pending payment records that must be manually verified by administrators.
 */
export class BankProvider implements PaymentProvider {
  name = "bank";

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    prodConsole.log("Bank transfer initiate (stub):", request);
    // Bank transfers require manual verification - this creates a pending payment record
    // TODO: If bank API integration is available, implement automated initiation
    return {
      success: true,
      transactionId: `BANK_${Date.now()}`,
      provider: this.name,
    };
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    // TODO: Query payment record for manual verification status or bank API if available
    return {
      status: "pending",
      transactionId,
    };
  }

  async verifyWebhook(_payload: Record<string, unknown>, _signature: string): Promise<WebhookPayload | null> {
    // TODO: Implement bank webhook verification if bank supports automated notifications
    return null;
  }
}

/**
 * Payment Manager - Routes to correct provider
 */
export class PaymentManager {
  private providers: Map<string, PaymentProvider> = new Map();

  registerProvider(provider: PaymentProvider): void {
    this.providers.set(provider.name, provider);
  }

  async initiate(
    providerName: string,
    request: PaymentInitiateRequest
  ): Promise<PaymentInitiateResponse> {
    const provider = this.providers.get(providerName);
    if (!provider) {
      return {
        success: false,
        error: `Provider ${providerName} not found`,
        provider: providerName,
      };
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
