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

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    try {
      const { data: payment } = await backendApi.get<{
        status: string;
        amount?: string;
        paid_at?: string;
        metadata?: Record<string, unknown>;
      }>(`/payments/status/${transactionId}`);

      if (!payment) {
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
      return { status: "failed", transactionId, error: message };
    }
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
      let _phoneNumber = "";
      let _mpesaReceiptNumber = "";
      let transactionDate = "";

      if (stkCallback.CallbackMetadata?.Item) {
        stkCallback.CallbackMetadata.Item.forEach((item) => {
          if (item.Name === "Amount") amount = normalizeExactMoney(item.Value) ?? "0.00";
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
