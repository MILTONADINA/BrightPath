import {
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
    AirtelMoneyConfig,
    AirtelAuthResponse,
    AirtelPaymentRequest,
    AirtelPaymentResponse,
    AIRTEL_ENDPOINTS,
} from './airtel-money-types';
import { prodConsole } from '@/lib/production-logger';

export const airtelConfig: AirtelMoneyConfig = {
    clientId: import.meta.env.VITE_AIRTEL_CLIENT_ID || '',
    clientSecret: import.meta.env.VITE_AIRTEL_CLIENT_SECRET || '',
    environment: (import.meta.env.VITE_AIRTEL_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
    callbackUrl: import.meta.env.VITE_AIRTEL_CALLBACK_URL || 'https://brightpath-1-8lx7.onrender.com/api/v1/webhooks/airtel',
};

/**
 * Airtel Money API Client
 */
export class AirtelMoneyClient {
    private accessToken: string | null = null;
    private tokenExpiry: Date | null = null;

    private getEndpoint(key: keyof typeof AIRTEL_ENDPOINTS.sandbox): string {
        return AIRTEL_ENDPOINTS[airtelConfig.environment][key];
    }

    /**
     * Get OAuth access token
     */
    private async getAccessToken(): Promise<string> {
        if (this.accessToken && this.tokenExpiry && new Date() < this.tokenExpiry) {
            return this.accessToken;
        }

        try {
            const response = await fetch(this.getEndpoint('auth'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    client_id: airtelConfig.clientId,
                    client_secret: airtelConfig.clientSecret,
                    grant_type: 'client_credentials',
                }),
            });

            if (!response.ok) {
                throw new Error(`Airtel Money OAuth failed: ${response.status}`);
            }

            const data: AirtelAuthResponse = await response.json();
            this.accessToken = data.access_token;
            this.tokenExpiry = new Date(Date.now() + (data.expires_in - 300) * 1000); // 5 min buffer

            prodConsole.log('[Airtel Money] Access token obtained');
            return this.accessToken;
        } catch (error) {
            prodConsole.error('[Airtel Money] Auth error:', error);
            throw error;
        }
    }

    /**
     * Initiate payment collection
     */
    async initiatePayment(request: AirtelPaymentRequest): Promise<AirtelPaymentResponse> {
        const token = await this.getAccessToken();

        const payload = {
            reference: request.reference,
            subscriber: {
                country: 'UG', // Uganda - adjust based on deployment
                currency: 'UGX',
                msisdn: request.phoneNumber.replace(/^\+/, ''), // Remove + prefix
            },
            transaction: {
                amount: request.amount,
                country: 'UG',
                currency: 'UGX',
                id: request.transactionId,
            },
        };

        try {
            prodConsole.log('[Airtel Money] Initiating payment:', {
                phone: request.phoneNumber,
                amount: request.amount,
                reference: request.reference,
            });

            const response = await fetch(this.getEndpoint('collection'), {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'X-Country': 'UG',
                    'X-Currency': 'UGX',
                },
                body: JSON.stringify(payload),
            });

            const data: AirtelPaymentResponse = await response.json();

            if (!data.status.success) {
                throw new Error(data.status.message);
            }

            prodConsole.log('[Airtel Money] Payment initiated:', data.data.transaction.id);
            return data;
        } catch (error) {
            prodConsole.error('[Airtel Money] Payment error:', error);
            throw error;
        }
    }
}

export const airtelMoneyClient = new AirtelMoneyClient();
