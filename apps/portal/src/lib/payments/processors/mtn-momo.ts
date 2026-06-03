import {
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
    MtnMomoConfig,
    MtnAuthResponse,
    MtnPaymentRequest,
    MtnPaymentResponse,
    MtnPaymentStatus,
    MTN_ENDPOINTS,
} from './mtn-momo-types';
import { prodConsole } from '@/lib/production-logger';

export const mtnConfig: MtnMomoConfig = {
    subscriptionKey: import.meta.env.VITE_MTN_SUBSCRIPTION_KEY || '',
    apiUser: import.meta.env.VITE_MTN_API_USER || '',
    apiKey: import.meta.env.VITE_MTN_API_KEY || '',
    environment: (import.meta.env.VITE_MTN_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
    callbackUrl: import.meta.env.VITE_MTN_CALLBACK_URL || 'https://brightpath-1-8lx7.onrender.com/api/v1/webhooks/mtn',
    targetEnvironment: import.meta.env.VITE_MTN_TARGET_ENVIRONMENT || 'sandbox',
};

/**
 * MTN MoMo Collections API Client
 * Used for collecting payments from customers
 */
export class MtnMomoClient {
    private accessToken: string | null = null;
    private tokenExpiry: Date | null = null;

    private getBaseUrl(): string {
        return MTN_ENDPOINTS[mtnConfig.environment].base + MTN_ENDPOINTS[mtnConfig.environment].collection;
    }

    /**
     * Get OAuth access token
     */
    private async getAccessToken(): Promise<string> {
        if (this.accessToken && this.tokenExpiry && new Date() < this.tokenExpiry) {
            return this.accessToken;
        }

        try {
            const credentials = btoa(`${mtnConfig.apiUser}:${mtnConfig.apiKey}`);

            const response = await fetch(`${this.getBaseUrl()}/token/`, {
                method: 'POST',
                headers: {
                    'Authorization': `Basic ${credentials}`,
                    'Ocp-Apim-Subscription-Key': mtnConfig.subscriptionKey,
                },
            });

            if (!response.ok) {
                throw new Error(`MTN MoMo OAuth failed: ${response.status}`);
            }

            const data: MtnAuthResponse = await response.json();
            this.accessToken = data.access_token;
            this.tokenExpiry = new Date(Date.now() + (data.expires_in - 300) * 1000); // 5 min buffer

            prodConsole.log('[MTN MoMo] Access token obtained');
            return this.accessToken;
        } catch (error) {
            prodConsole.error('[MTN MoMo] Auth error:', error);
            throw error;
        }
    }

    /**
     * Generate UUID v4 for reference ID
     */
    private generateUUID(): string {
        return crypto.randomUUID();
    }

    /**
     * Request payment from customer (Collections API)
     */
    async requestToPay(request: MtnPaymentRequest): Promise<MtnPaymentResponse> {
        const token = await this.getAccessToken();
        const referenceId = this.generateUUID();

        try {
            prodConsole.log('[MTN MoMo] Requesting payment:', {
                amount: request.amount,
                currency: request.currency,
                phone: request.payer.partyId,
                externalId: request.externalId,
            });

            const response = await fetch(`${this.getBaseUrl()}/requesttopay`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'X-Reference-Id': referenceId,
                    'X-Target-Environment': mtnConfig.targetEnvironment,
                    'Ocp-Apim-Subscription-Key': mtnConfig.subscriptionKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(request),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`MTN MoMo request failed: ${response.status} - ${errorText}`);
            }

            prodConsole.log('[MTN MoMo] Payment request initiated:', referenceId);
            return { referenceId };
        } catch (error) {
            prodConsole.error('[MTN MoMo] Payment error:', error);
            throw error;
        }
    }

    /**
     * Check payment status
     */
    async getPaymentStatus(referenceId: string): Promise<MtnPaymentStatus> {
        const token = await this.getAccessToken();

        try {
            const response = await fetch(`${this.getBaseUrl()}/requesttopay/${referenceId}`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'X-Target-Environment': mtnConfig.targetEnvironment,
                    'Ocp-Apim-Subscription-Key': mtnConfig.subscriptionKey,
                },
            });

            if (!response.ok) {
                throw new Error(`MTN MoMo status check failed: ${response.status}`);
            }

            const status: MtnPaymentStatus = await response.json();

            prodConsole.log('[MTN MoMo] Payment status:', {
                referenceId,
                status: status.status,
                amount: status.amount,
            });

            return status;
        } catch (error) {
            prodConsole.error('[MTN MoMo] Status check error:', error);
            throw error;
        }
    }

    /**
     * Parse payment status into standardized format
     */
    parseStatus(mtnStatus: MtnPaymentStatus['status']): 'pending' | 'completed' | 'failed' {
        switch (mtnStatus) {
            case 'SUCCESSFUL':
                return 'completed';
            case 'FAILED':
                return 'failed';
            case 'PENDING':
            default:
                return 'pending';
        }
    }
}

export const mtnMomoClient = new MtnMomoClient();
