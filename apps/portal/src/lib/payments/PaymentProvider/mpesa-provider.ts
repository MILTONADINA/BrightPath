/**
 * M-Pesa Mobile Money Provider
 */

import { prodConsole } from "@/lib/production-logger";
import { backendApi } from "@/lib/api/backendApi";
import { handlePaymentError, InitiationError, VerificationError, WebhookError } from "../errors";
import type {
  PaymentProvider,
  PaymentInitiateRequest,
  PaymentInitiateResponse,
  PaymentStatusResponse,
  WebhookPayload
} from "../types";
import { exactMoneyMinorUnits, normalizeExactMoney } from "@/lib/exact-money";

export class MPesaProvider implements PaymentProvider {
  name = "mpesa";

  // Credentials stay server-side: the backend holds and uses the gateway
  // configuration, so the browser provider does not retain them.
  constructor(_config: {
    consumerKey: string;
    consumerSecret: string;
    shortcode: string;
    passkey: string;
    isSandbox?: boolean;
  }) {}

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    try {
      const idempotencyKey = `${Date.now()}-${crypto.randomUUID()}`;
      const amountMinor = exactMoneyMinorUnits(request.amount);
      const wholeShillings = amountMinor === null ? null : amountMinor / 100n;
      if (
        amountMinor === null || amountMinor <= 0n || amountMinor % 100n !== 0n ||
        wholeShillings === null || wholeShillings > BigInt(Number.MAX_SAFE_INTEGER)
      ) {
        throw new InitiationError("M-Pesa amount must be a safe whole-shilling value", this.name);
      }

      const { data } = await backendApi.post('/finance/mpesa/initiate', {
        invoice_id: request.reference,
        phone_number: request.phoneNumber || "",
        amount: Number(wholeShillings), // justified: positive integer was bounded to MAX_SAFE_INTEGER above
      }, {
        headers: { "idempotency-key": idempotencyKey },
      });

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

  async getStatus(_transactionId: string): Promise<PaymentStatusResponse> {
    // The adapter reads CheckoutRequestID, but Nest returns checkoutRequestId.
    // Its fabricated fallback must not be sent to the real scoped status route.
    throw new VerificationError(
      "Payment status is not available. The payment outcome is unknown; do not initiate another charge.",
      this.name,
      "PAYMENT_STATUS_NOT_AVAILABLE",
    );
  }

  async verifyWebhook(payload: Record<string, unknown>, _signature: string): Promise<WebhookPayload | null> {
    try {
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

      let amount = "0.00";
      let transactionDate = "";

      if (stkCallback.CallbackMetadata?.Item) {
        stkCallback.CallbackMetadata.Item.forEach((item) => {
          if (item.Name === "Amount") amount = normalizeExactMoney(item.Value) ?? "0.00";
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
