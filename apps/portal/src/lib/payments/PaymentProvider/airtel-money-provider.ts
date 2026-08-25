/**
 * Airtel Money Provider
 */

import { prodConsole } from "@/lib/production-logger";
import { backendApi } from "@/lib/api/backendApi";
import { handlePaymentError, InitiationError, VerificationError, WebhookError } from "../errors";
import { normalizeExactMoney, toExactMoneyString } from "@/lib/exact-money";
import type {
  PaymentProvider,
  PaymentInitiateRequest,
  PaymentInitiateResponse,
  PaymentStatusResponse,
  WebhookPayload
} from "../types";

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
      if (!request.phoneNumber) throw new InitiationError("Phone number is required for Airtel Money", this.name);

      const idempotencyKey = `${Date.now()}-${Math.random().toString(36).substring(7)}`;
      // INV-MONEY-002: MobileMoneyInitiateDto.amount is @IsExactMoney — a
      // required exact decimal string this body was omitting entirely.
      // NOTE (unrelated, pre-existing): the DTO takes `phone` and `reference`
      // and has NO `currency`, so this body still fails forbidNonWhitelisted —
      // this provider is unwired (no non-test caller) and its shape drift is
      // tracked separately from the money contract.
      const { data } = await backendApi.post('/finance/payments/airtel/initiate', {
        invoiceId: request.reference, phoneNumber: request.phoneNumber,
        amount: toExactMoneyString(request.amount), currency: request.currency || "UGX",
      }, { headers: { "idempotency-key": idempotencyKey } });

      if (data?.error) throw new InitiationError(data.error || "Airtel Money payment initiation failed", this.name);

      return { success: true, transactionId: data?.transactionId || `AIRTEL_${Date.now()}`, provider: this.name };
    } catch (error) {
      return handlePaymentError(error, this.name, "Airtel Money Initiation");
    }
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
      prodConsole.error("Airtel Money status check exception:", error);
      const message = error instanceof Error ? error.message : "Unknown error";
      return { status: "failed", transactionId, error: message };
    }
  }

  async verifyWebhook(payload: Record<string, unknown>, _signature: string): Promise<WebhookPayload | null> {
    try {
      const data = payload as {
        transaction?: { id?: string; status?: string; amount?: string; currency?: string; airtel_money_id?: string };
      };

      if (!data.transaction?.id || !data.transaction?.status) throw new WebhookError("Invalid webhook payload", this.name);

      let status: string;
      const airtelStatus = data.transaction.status.toUpperCase();
      if (airtelStatus === "SUCCESS" || airtelStatus === "COMPLETED") status = "success";
      else if (airtelStatus === "FAILED" || airtelStatus === "REJECTED") status = "failed";
      else status = "pending";

      return {
        provider: this.name, transactionId: data.transaction.id, status,
        amount: normalizeExactMoney(data.transaction.amount || "0") ?? "0.00", currency: data.transaction.currency || "UGX",
        reference: data.transaction.airtel_money_id || data.transaction.id, timestamp: new Date().toISOString(), raw: payload,
      };
    } catch (error) {
      prodConsole.error("Airtel Money webhook verification error:", error);
      return null;
    }
  }
}
