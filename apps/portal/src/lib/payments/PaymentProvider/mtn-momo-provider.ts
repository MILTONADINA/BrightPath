/**
 * MTN Mobile Money Provider
 */

import { prodConsole } from "@/lib/production-logger";
import { backendApi } from "@/lib/api/backendApi";
import { handlePaymentError, InitiationError, VerificationError, WebhookError } from "../errors";
import { normalizeExactMoney, toExactMoneyString } from "@/lib/exact-money";
import type {
  PaymentProvider,
  PaymentInitiateResponse,
  PaymentStatusResponse,
  WebhookPayload
} from "../types";

export class MTNMoMoProvider implements PaymentProvider {
  name = "mtn_momo";

  // Constructor signature kept for call-site compatibility; the config was
  // never read by any method, so nothing is retained.
  constructor(_config: { apiKey: string; apiUser: string; subscriptionKey: string }) {}

  async initiate(params: {
    amount: string;
    currency: string;
    phoneNumber?: string;
    reference: string;
  }): Promise<PaymentInitiateResponse> {
    if (!params.phoneNumber) {
      return { success: false, provider: this.name, error: "Phone number is required for MTN MoMo" };
    }

    const supportedCurrencies = ['UGX', 'GHS', 'XOF', 'XAF', 'RWF', 'ZMW'];
    if (!supportedCurrencies.includes(params.currency)) {
      return { success: false, provider: this.name, error: `Unsupported currency: ${params.currency}. MTN MoMo supports: ${supportedCurrencies.join(', ')}` };
    }

    try {
      const idempotencyKey = `${Date.now()}-${crypto.randomUUID()}`;

      const { data } = await backendApi.post('/finance/payments/mtn/initiate', {
        invoiceId: params.reference,
        phoneNumber: params.phoneNumber,
        // INV-MONEY-002: MobileMoneyInitiateDto.amount is @IsExactMoney.
        amount: toExactMoneyString(params.amount),
        currency: params.currency,
      }, {
        headers: { "idempotency-key": idempotencyKey },
      });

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
      const { data: payment } = await backendApi.get<{
        status: string; amount?: string; paid_at?: string; metadata?: Record<string, unknown>;
      }>(`/payments/status/${transactionId}`);

      if (!payment) throw new VerificationError("Payment not found", this.name);

      const statusMap: Record<string, "pending" | "success" | "failed" | "cancelled"> = {
        pending: "pending", completed: "success", failed: "failed", cancelled: "cancelled",
      };

      return { status: statusMap[payment.status] || "pending", transactionId, amount: payment.amount || undefined, paidAt: payment.paid_at || undefined };
    } catch (error) {
      prodConsole.error("MTN MoMo status check exception:", error);
      const message = error instanceof Error ? error.message : "Unknown error";
      return { status: "failed", transactionId, error: message };
    }
  }

  async verifyWebhook(payload: Record<string, unknown>, _signature: string): Promise<WebhookPayload | null> {
    try {
      const data = payload as {
        referenceId?: string; status?: string; amount?: string; currency?: string;
        externalId?: string; payerMessage?: string; financialTransactionId?: string;
      };

      if (!data.referenceId || !data.status) throw new WebhookError("Invalid webhook payload", this.name);

      let status: string;
      if (data.status === "SUCCESSFUL" || data.status === "SUCCESS") status = "success";
      else if (data.status === "FAILED" || data.status === "REJECTED") status = "failed";
      else status = "pending";

      return {
        provider: this.name, transactionId: data.referenceId, status,
        amount: normalizeExactMoney(data.amount || "0") ?? "0.00", currency: data.currency || "UGX",
        reference: data.externalId || data.referenceId, timestamp: new Date().toISOString(), raw: payload,
      };
    } catch (error) {
      prodConsole.error("MTN MoMo webhook verification error:", error);
      return null;
    }
  }
}
