
import { PaymentProvider, PaymentInitiateRequest, PaymentInitiateResponse, PaymentStatusResponse, WebhookPayload } from './PaymentProvider';
import { InitiationError } from './errors';

export class MockProvider implements PaymentProvider {
  name = 'mock';

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    if (request.amount < 0) {
      throw new InitiationError('Amount cannot be negative', this.name);
    }

    if (request.metadata?.scenario === 'fail') {
      return {
        success: false,
        error: 'Mock failure scenario',
        provider: this.name,
      };
    }

    return {
      success: true,
      transactionId: `MOCK_${Date.now()}`,
      provider: this.name,
    };
  }

  async getStatus(transactionId: string): Promise<PaymentStatusResponse> {
    if (transactionId.includes('FAIL')) {
      return { status: 'failed', transactionId };
    }
    if (transactionId.includes('PENDING')) {
      return { status: 'pending', transactionId };
    }
    return { status: 'success', transactionId, amount: 100, paidAt: new Date().toISOString() };
  }

  async verifyWebhook(payload: Record<string, unknown>, _signature: string): Promise<WebhookPayload | null> {
    const { transactionId, status, amount, currency, reference } = payload;
    if (!transactionId || !status || !amount || !currency || !reference) {
      return null;
    }

    return {
      provider: this.name,
      transactionId: transactionId as string,
      status: status as string,
      amount: amount as number,
      currency: currency as string,
      reference: reference as string,
      timestamp: new Date().toISOString(),
      raw: payload,
    };
  }
}
