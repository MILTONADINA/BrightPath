/**
 * Card and Bank Payment Providers
 */

import { prodConsole } from "@/lib/production-logger";
import { backendApi } from "@/lib/api/backendApi";
import { handlePaymentError, InitiationError, VerificationError, WebhookError } from "../errors";
import { formatExactMoneyMinorUnits, normalizeExactMoney, toExactMoneyString } from "@/lib/exact-money";
import type {
  PaymentProvider,
  PaymentInitiateRequest,
  PaymentInitiateResponse,
  PaymentStatusResponse,
  WebhookPayload
} from "../types";

export class CardProvider implements PaymentProvider {
  name = "card";

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    // GATED (API-drift sweep): this generic PaymentProvider abstraction is not
    // wired to any portal page/component — the live card/Stripe flow runs
    // through `POST /finance/stripe/create-intent` (FinanceGatewayPaymentsController),
    // which takes { invoiceId, amount } rather than this provider's
    // { reference, email, currency } shape. There is no `/payments/card/initiate`
    // backend route, so we fail fast with a structured error instead of firing a
    // doomed 404. Re-enable only after porting this provider onto the finance
    // gateway endpoint (and passing the required `amount`).
    return handlePaymentError(
      new InitiationError(
        "Card payments are handled by the finance gateway flow, not this provider.",
        this.name,
      ),
      this.name,
      request.reference ?? "Card Payment Initiation",
    );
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
      prodConsole.error("Card payment status check exception:", error);
      const message = error instanceof Error ? error.message : "Unknown error";
      return { status: "failed", transactionId, error: message };
    }
  }

  async verifyWebhook(payload: Record<string, unknown>, _signature: string): Promise<WebhookPayload | null> {
    try {
      const event = payload as {
        id?: string; type?: string;
        data?: { object?: { id?: string; amount?: number; currency?: string; status?: string; metadata?: Record<string, string> } }; // justified: Stripe's webhook amount is integer minor units, never Decimal major-unit money.
      };

      if (!event.type || !event.data?.object) throw new WebhookError("Invalid webhook payload", this.name);

      if (import.meta.env.PROD) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn("Stripe webhook signature verification should be done server-side");
      }

      const paymentIntent = event.data.object;

      let status: string;
      if (paymentIntent.status === "succeeded") status = "success";
      else if (paymentIntent.status === "canceled") status = "cancelled";
      else if (paymentIntent.status === "failed") status = "failed";
      else status = "pending";

      const providerMinor = paymentIntent.amount ?? 0;
      if (!Number.isSafeInteger(providerMinor) || providerMinor < 0) {
        throw new WebhookError("Invalid Stripe minor-unit amount", this.name);
      }
      return {
        provider: this.name,
        transactionId: paymentIntent.id || "",
        status,
        amount: formatExactMoneyMinorUnits(BigInt(providerMinor)),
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

  async initiate(params: {
    amount: string;
    currency: string;
    reference: string;
    description: string;
    metadata?: Record<string, unknown>;
  }): Promise<PaymentInitiateResponse> {
    if (!params.metadata?.tenant_id) {
       return handlePaymentError(new InitiationError("Tenant ID is required for bank transfers.", this.name), this.name, params.reference);
    }

    try {
      // INV-MONEY-002: BankInitiateDto.amount is @IsExactMoney — an exact
      // decimal string; a JSON number is rejected outright.
      const { data } = await backendApi.post<{ id: string }>('/payments/bank/initiate', {
        amount: toExactMoneyString(params.amount), currency: params.currency, payment_method: "bank_transfer",
        payment_reference: params.reference, tenant_id: params.metadata.tenant_id,
        description: params.description, metadata: params.metadata,
      });

      return { success: true, transactionId: data?.id || `bank-${params.reference}`, provider: this.name };
    } catch (error) {
      return handlePaymentError(error, this.name, "Bank Transfer Initiation");
    }
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    try {
      const { data: payment } = await backendApi.get<{
        status: string; amount?: string; paid_at?: string; metadata?: Record<string, unknown>;
      }>(`/payments/status/${transactionId}`);

      if (!payment) throw new VerificationError("Payment not found", this.name);

      const statusMap: Record<string, "pending" | "success" | "failed" | "cancelled"> = {
        pending: "pending", completed: "success", verified: "success",
        failed: "failed", rejected: "failed", cancelled: "cancelled",
      };

      return { status: statusMap[payment.status] || "pending", transactionId, amount: payment.amount || undefined, paidAt: payment.paid_at || undefined };
    } catch (error) {
      prodConsole.error("Bank transfer status check exception:", error);
      const message = error instanceof Error ? error.message : "Unknown error";
      return { status: "pending", transactionId, error: message };
    }
  }

  async verifyWebhook(payload: Record<string, unknown>, _signature: string): Promise<WebhookPayload | null> {
    try {
      const data = payload as {
        transactionId?: string; reference?: string; status?: string;
        amount?: string; currency?: string; timestamp?: string;
      };

      if (!data.transactionId || !data.status) throw new WebhookError("Invalid webhook payload", this.name);

      let status: string;
      const bankStatus = data.status.toUpperCase();
      if (bankStatus === "SUCCESS" || bankStatus === "COMPLETED" || bankStatus === "VERIFIED") status = "success";
      else if (bankStatus === "FAILED" || bankStatus === "REJECTED") status = "failed";
      else status = "pending";

      return {
        provider: this.name, transactionId: data.transactionId, status,
        amount: normalizeExactMoney(data.amount || "0") ?? "0.00", currency: data.currency || "USD",
        reference: data.reference || data.transactionId,
        timestamp: data.timestamp || new Date().toISOString(), raw: payload,
      };
    } catch (error) {
      prodConsole.error("Bank transfer webhook verification error:", error);
      return null;
    }
  }
}
