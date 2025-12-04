/**
 * Payment Provider Types
 * Interfaces for payment provider implementations
 */

export interface PaymentInitiateRequest {
  amount: number;
  currency: string;
  reference: string;
  description?: string;
  phoneNumber?: string;
  email?: string;
  metadata?: Record<string, unknown>;
}

export interface PaymentInitiateResponse {
  success: boolean;
  transactionId?: string;
  checkoutUrl?: string;
  provider: string;
  error?: string;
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
  raw: Record<string, unknown>;
}

export interface PaymentProvider {
  name: string;
  initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse>;
  getStatus(transactionId: string): Promise<PaymentStatusResponse>;
  verifyWebhook(payload: Record<string, unknown>, signature: string): Promise<WebhookPayload | null>;
}
