/**
 * Mobile Money Payment Providers: M-Pesa, MTN MoMo, Airtel Money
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

      const { data } = await backendApi.post('/payments/mpesa/initiate', {
        invoice_id: request.reference,
        phone_number: request.phoneNumber || "",
        amount: request.amount,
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
        amount?: number;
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

      const { data } = await backendApi.post('/payments/mtn/initiate', {
        invoiceId: params.reference,
        phoneNumber: params.phoneNumber,
        amount: params.amount,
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
        status: string; amount?: number; paid_at?: string; metadata?: Record<string, unknown>;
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
        amount: parseFloat(data.amount || "0"), currency: data.currency || "UGX",
        reference: data.externalId || data.referenceId, timestamp: new Date().toISOString(), raw: payload,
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
      if (!request.phoneNumber) throw new InitiationError("Phone number is required for Airtel Money", this.name);

      const idempotencyKey = `${Date.now()}-${Math.random().toString(36).substring(7)}`;
      const { data } = await backendApi.post('/payments/airtel/initiate', {
        invoiceId: request.reference, phoneNumber: request.phoneNumber, currency: request.currency || "UGX",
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
        status: string; amount?: number; paid_at?: string; metadata?: Record<string, unknown>;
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
        amount: parseFloat(data.transaction.amount || "0"), currency: data.transaction.currency || "UGX",
        reference: data.transaction.airtel_money_id || data.transaction.id, timestamp: new Date().toISOString(), raw: payload,
      };
    } catch (error) {
      prodConsole.error("Airtel Money webhook verification error:", error);
      return null;
    }
  }
}
