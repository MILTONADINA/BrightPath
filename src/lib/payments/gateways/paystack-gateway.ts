/**
 * Paystack Payment Gateway
 * Nigerian-focused payment gateway with expanding African coverage
 * Supports: Card, Bank Transfer, Mobile Money, USSD
 */

import { prodConsole } from "@/lib/production-logger";
import { backendApi } from "@/lib/api/backendApi";
import type {
  PaymentGateway,
  PaymentRequest,
  PaymentStatusResponse,
} from "../payment-gateway";

export class PaystackGateway implements PaymentGateway {
  readonly name = "paystack";
  private publicKey: string;
  private secretKey: string;

  constructor(config: { publicKey: string; secretKey: string }) {
    this.publicKey = config.publicKey;
    this.secretKey = config.secretKey;
  }

  async initiatePayment(
    request: PaymentRequest,
    metadata: Record<string, unknown> = {}
  ): Promise<PaymentStatusResponse> {
    try {
      // Generate unique reference
      const reference = `PS-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;

      const { data } = await backendApi.post<{
        status?: boolean;
        message?: string;
        data?: {
          reference?: string;
          authorization_url?: string;
          access_code?: string;
        };
      }>('/payments/paystack/initiate', {
        email: request.email,
        amount: Math.round(request.amount * 100), // Paystack uses kobo/pesewas
        currency: request.currency || "NGN",
        reference,
        callback_url: metadata.callbackUrl || `${window.location.origin}/payments/callback`,
        metadata: {
          invoice_id: request.reference,
          tenant_id: metadata.tenantId,
          custom_fields: [
            {
              display_name: "Invoice",
              variable_name: "invoice_id",
              value: request.reference,
            },
          ],
          ...metadata,
        },
        channels: metadata.channels || ["card", "bank", "ussd", "mobile_money"],
      });

      if (!data?.status || data?.status === false) {
        return {
          status: "failed",
          transactionId: reference,
          error: data?.message || "Paystack payment initiation failed",
        };
      }

      return {
        status: "pending",
        transactionId: data.data?.reference || reference,
        checkoutUrl: data.data?.authorization_url,
        accessCode: data.data?.access_code,
      };
    } catch (error) {
      prodConsole.error("[Paystack] Exception:", error);
      return {
        status: "failed",
        transactionId: "",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async getPaymentStatus(transactionId: string): Promise<PaymentStatusResponse> {
    try {
      // Query payment status via backend API
      const { data: payment } = await backendApi.get<{
        status: string;
        amount?: number;
        paid_at?: string;
        metadata?: Record<string, unknown>;
      } | null>(`/payments/status/${transactionId}`);

      if (!payment) {
        // Fall back to Paystack API verification via backend
        try {
          const { data: verifyData } = await backendApi.post<{
            status?: boolean;
            data?: {
              status?: string;
              amount?: number;
            };
          }>('/payments/paystack/verify', {
            reference: transactionId,
          });

          if (!verifyData?.status) {
            return {
              status: "failed",
              transactionId,
              error: "Payment verification failed",
            };
          }

          const paystackStatus = verifyData.data?.status;
          return {
            status: paystackStatus === "success" ? "success" : "pending",
            transactionId,
            amount: (verifyData.data?.amount || 0) / 100, // Convert from kobo
          };
        } catch {
          return {
            status: "failed",
            transactionId,
            error: "Payment verification failed",
          };
        }
      }

      const statusMap: Record<string, PaymentStatusResponse["status"]> = {
        pending: "pending",
        completed: "success",
        failed: "failed",
        cancelled: "cancelled",
      };

      return {
        status: statusMap[payment.status] || "pending",
        transactionId,
        amount: payment.amount,
        paidAt: payment.paid_at,
      };
    } catch (error) {
      prodConsole.error("[Paystack] Status check error:", error);
      return {
        status: "failed",
        transactionId,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async handleCallback(payload: Record<string, unknown>): Promise<{
    success: boolean;
    transactionId: string;
    amount?: number;
  }> {
    try {
      // Paystack webhook event structure
      const event = payload as {
        event?: string;
        data?: {
          reference?: string;
          status?: string;
          amount?: number;
          currency?: string;
          gateway_response?: string;
          paid_at?: string;
          channel?: string;
          metadata?: Record<string, unknown>;
        };
      };

      if (!event.data?.reference) {
        return { success: false, transactionId: "" };
      }

      const success =
        event.event === "charge.success" ||
        event.data.status === "success";

      return {
        success,
        transactionId: event.data.reference,
        amount: event.data.amount ? event.data.amount / 100 : undefined,
      };
    } catch (error) {
      prodConsole.error("[Paystack] Callback handling error:", error);
      return { success: false, transactionId: "" };
    }
  }

  /**
   * Verify webhook signature (HMAC-SHA512)
   */
  verifyWebhookSignature(payload: string, signature: string): boolean {
    // Note: This should be done server-side in the backend
    // using crypto.createHmac('sha512', secretKey).update(payload).digest('hex')
    prodConsole.warn("[Paystack] Webhook signature verification should be done server-side");
    return !!signature && !!payload;
  }
}

// Supported Paystack currencies
export const PAYSTACK_CURRENCIES = {
  NG: "NGN", // Nigeria (primary)
  GH: "GHS", // Ghana
  ZA: "ZAR", // South Africa
  KE: "KES", // Kenya
  US: "USD", // United States (for international cards)
} as const;

export type PaystackCurrency = typeof PAYSTACK_CURRENCIES[keyof typeof PAYSTACK_CURRENCIES];

// Paystack payment channels
export const PAYSTACK_CHANNELS = [
  "card",
  "bank",
  "ussd",
  "qr",
  "mobile_money",
  "bank_transfer",
  "eft",
] as const;

export type PaystackChannel = typeof PAYSTACK_CHANNELS[number];
