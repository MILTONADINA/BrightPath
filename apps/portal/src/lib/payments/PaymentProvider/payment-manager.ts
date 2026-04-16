/**
 * Payment Manager - Routes to correct provider
 */

import { handlePaymentError, InitiationError } from "../errors";
import type {
  PaymentProvider,
  PaymentInitiateRequest,
  PaymentInitiateResponse,
  PaymentStatusResponse,
  WebhookPayload
} from "../types";

export class PaymentManager {
  private providers = new Map<string, PaymentProvider>();

  registerProvider(provider: PaymentProvider): void {
    this.providers.set(provider.name, provider);
  }

  async initiate(
    providerName: string,
    request: PaymentInitiateRequest
  ): Promise<PaymentInitiateResponse> {
    const provider = this.providers.get(providerName);
    if (!provider) {
      return handlePaymentError(new InitiationError(`Provider ${providerName} not found`, providerName), providerName, "Payment Initiation");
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
