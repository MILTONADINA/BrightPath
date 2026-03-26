/**
 * Flutterwave Payment Gateway
 * Multi-country payment aggregator for African markets
 * Supports: Card, Bank Transfer, Mobile Money, USSD
 */

import { prodConsole } from "@/lib/production-logger";
import { backendApi } from "@/lib/api/backendApi";
import type {
  PaymentGateway,
  PaymentRequest,
  PaymentStatusResponse,
} from "../payment-gateway";

export class FlutterwaveGateway implements PaymentGateway {
  readonly name = "flutterwave";
  private publicKey: string;
  private secretKey: string;
  private encryptionKey: string;

  constructor(config: {
    publicKey: string;
    secretKey: string;
    encryptionKey: string;
  }) {
    this.publicKey = config.publicKey;
    this.secretKey = config.secretKey;
    this.encryptionKey = config.encryptionKey;
  }

  async initiatePayment(
    request: PaymentRequest,
    metadata: Record<string, unknown> = {}
  ): Promise<PaymentStatusResponse> {
    try {
      // Generate unique transaction reference
      const txRef = `FLW-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;

      const { data } = await backendApi.post<{
        status?: string;
        message?: string;
        data?: {
          tx_ref?: string;
          link?: string;
        };
      }>('/payments/flutterwave/initiate', {
        tx_ref: txRef,
        amount: request.amount,
        currency: request.currency || "NGN",
        redirect_url: metadata.redirectUrl || `${window.location.origin}/payments/callback`,
        customer: {
          email: request.email,
          phone_number: request.phoneNumber,
          name: request.customerName,
        },
        payment_options: metadata.paymentOptions || "card,banktransfer,mobilemoney,ussd",
        customizations: {
          title: metadata.title || "BrightPath Payment",
          description: request.description || `Payment for ${request.reference}`,
          logo: metadata.logo || `${window.location.origin}/icon-192.png`,
        },
        meta: {
          invoice_id: request.reference,
          tenant_id: metadata.tenantId,
          ...metadata,
        },
      });

      if (data?.status === "error") {
        return {
          status: "failed",
          transactionId: txRef,
          error: data.message || "Flutterwave payment initiation failed",
        };
      }

      return {
        status: "pending",
        transactionId: data?.data?.tx_ref || txRef,
        checkoutUrl: data?.data?.link,
      };
    } catch (error) {
      prodConsole.error("[Flutterwave] Exception:", error);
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
        // Fall back to Flutterwave API verification via backend
        try {
          const { data: verifyData } = await backendApi.post<{
            status?: string;
            data?: {
              status?: string;
              amount?: number;
            };
          }>('/payments/flutterwave/verify', {
            tx_ref: transactionId,
          });

          if (verifyData?.status !== "success") {
            return {
              status: "failed",
              transactionId,
              error: "Payment verification failed",
            };
          }

          return {
            status: verifyData.data?.status === "successful" ? "success" : "pending",
            transactionId,
            amount: verifyData.data?.amount,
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
      prodConsole.error("[Flutterwave] Status check error:", error);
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
      // Flutterwave callback structure
      const data = payload as {
        status?: string;
        tx_ref?: string;
        transaction_id?: number;
        flw_ref?: string;
        amount?: number;
        currency?: string;
        charged_amount?: number;
      };

      if (!data.tx_ref || !data.status) {
        return { success: false, transactionId: "" };
      }

      const success = data.status === "successful" || data.status === "completed";

      return {
        success,
        transactionId: data.tx_ref,
        amount: data.charged_amount || data.amount,
      };
    } catch (error) {
      prodConsole.error("[Flutterwave] Callback handling error:", error);
      return { success: false, transactionId: "" };
    }
  }
}

// Supported Flutterwave currencies by country
export const FLUTTERWAVE_CURRENCIES = {
  NG: "NGN", // Nigeria
  GH: "GHS", // Ghana
  KE: "KES", // Kenya
  UG: "UGX", // Uganda
  ZA: "ZAR", // South Africa
  TZ: "TZS", // Tanzania
  RW: "RWF", // Rwanda
  CM: "XAF", // Cameroon
  CI: "XOF", // Cote d'Ivoire
  SN: "XOF", // Senegal
  UK: "GBP", // United Kingdom
  US: "USD", // United States
  EU: "EUR", // Europe
} as const;

export type FlutterwaveCurrency = typeof FLUTTERWAVE_CURRENCIES[keyof typeof FLUTTERWAVE_CURRENCIES];
