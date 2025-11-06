/**
 * Payment Provider Abstraction
 * Supports: M-Pesa, MTN Mobile Money, Airtel Money, Card, Bank
 */

import { prodConsole } from "@/lib/production-logger";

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
  private consumerKey: string;
  private consumerSecret: string;
  private shortcode: string;
  private passkey: string;
  private isSandbox: boolean;

  constructor(config: {
    consumerKey: string;
    consumerSecret: string;
    shortcode: string;
    passkey: string;
    isSandbox?: boolean;
  }) {
    this.consumerKey = config.consumerKey;
    this.consumerSecret = config.consumerSecret;
    this.shortcode = config.shortcode;
    this.passkey = config.passkey;
    this.isSandbox = config.isSandbox || false;
  }

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    // Stub implementation - actual M-Pesa STK Push logic would go here
    prodConsole.log("M-Pesa initiate:", request);
    return {
      success: true,
      transactionId: `MPESA_${Date.now()}`,
      provider: this.name,
    };
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    prodConsole.log("M-Pesa status check:", transactionId);
    return {
      status: "pending",
      transactionId,
    };
  }

  async verifyWebhook(payload: Record<string, unknown>, signature: string): Promise<WebhookPayload | null> {
    // Stub - actual webhook verification logic
    return null;
  }
}

/**
 * MTN Mobile Money Provider
 */
export class MTNMoMoProvider implements PaymentProvider {
  name = "mtn_momo";
  private apiKey: string;
  private apiUser: string;
  private subscriptionKey: string;

  constructor(config: { apiKey: string; apiUser: string; subscriptionKey: string }) {
    this.apiKey = config.apiKey;
    this.apiUser = config.apiUser;
    this.subscriptionKey = config.subscriptionKey;
  }

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    prodConsole.log("MTN MoMo initiate:", request);
    return {
      success: true,
      transactionId: `MTN_${Date.now()}`,
      provider: this.name,
    };
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    return {
      status: "pending",
      transactionId,
    };
  }

  async verifyWebhook(payload: Record<string, unknown>, signature: string): Promise<WebhookPayload | null> {
    return null;
  }
}

/**
 * Airtel Money Provider
 */
export class AirtelMoneyProvider implements PaymentProvider {
  name = "airtel_money";
  private clientId: string;
  private clientSecret: string;

  constructor(config: { clientId: string; clientSecret: string }) {
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
  }

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    prodConsole.log("Airtel Money initiate:", request);
    return {
      success: true,
      transactionId: `AIRTEL_${Date.now()}`,
      provider: this.name,
    };
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    return {
      status: "pending",
      transactionId,
    };
  }

  async verifyWebhook(payload: Record<string, unknown>, signature: string): Promise<WebhookPayload | null> {
    return null;
  }
}

/**
 * Card Provider (Generic - can be Stripe, Flutterwave, etc.)
 */
export class CardProvider implements PaymentProvider {
  name = "card";

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    prodConsole.log("Card payment initiate:", request);
    return {
      success: true,
      transactionId: `CARD_${Date.now()}`,
      checkoutUrl: "/checkout/card",
      provider: this.name,
    };
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    return {
      status: "pending",
      transactionId,
    };
  }

  async verifyWebhook(payload: Record<string, unknown>, signature: string): Promise<WebhookPayload | null> {
    return null;
  }
}

/**
 * Bank Transfer Provider
 */
export class BankProvider implements PaymentProvider {
  name = "bank";

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    prodConsole.log("Bank transfer initiate:", request);
    return {
      success: true,
      transactionId: `BANK_${Date.now()}`,
      provider: this.name,
    };
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    return {
      status: "pending",
      transactionId,
    };
  }

  async verifyWebhook(payload: Record<string, unknown>, signature: string): Promise<WebhookPayload | null> {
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
