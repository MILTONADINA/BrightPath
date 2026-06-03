import {
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
    MpesaAuthResponse,
    MpesaSTKPushRequest,
    MpesaSTKPushResponse,
    MpesaQueryRequest,
    MpesaQueryResponse,
    PaymentStatus,
} from './mpesa-types';
import { mpesaConfig, getMpesaEndpoint, formatPhoneNumber } from './mpesa-config';
import { prodConsole } from '@/lib/production-logger';

/**
 * M-Pesa Daraja API Client
 * Implements STK Push (Lipa Na M-Pesa Online) payment flow
 */
export class MpesaClient {
    private accessToken: string | null = null;
    private tokenExpiry: Date | null = null;

    /**
     * Get OAuth access token from M-Pesa API
     * Tokens expire after 1 hour, so we cache and reuse
     */
    private async getAccessToken(): Promise<string> {
        // Return cached token if still valid
        if (this.accessToken && this.tokenExpiry && new Date() < this.tokenExpiry) {
            return this.accessToken;
        }

        try {
            const credentials = btoa(`${mpesaConfig.consumerKey}:${mpesaConfig.consumerSecret}`);

            const response = await fetch(getMpesaEndpoint('oauth'), {
                method: 'GET',
                headers: {
                    'Authorization': `Basic ${credentials}`,
                },
            });

            if (!response.ok) {
                throw new Error(`M-Pesa OAuth failed: ${response.status} ${response.statusText}`);
            }

            const data: MpesaAuthResponse = await response.json();
            this.accessToken = data.access_token;

            // Token expires in 3599 seconds (just under 1 hour)
            // Set expiry to 50 minutes to be safe
            this.tokenExpiry = new Date(Date.now() + 50 * 60 * 1000);

            prodConsole.log('[M-Pesa] Access token obtained, expires at:', this.tokenExpiry);
            return this.accessToken;
        } catch (error) {
            prodConsole.error('[M-Pesa] Failed to get access token:', error);
            throw new Error('Failed to authenticate with M-Pesa API');
        }
    }

    /**
     * Generate password for STK Push
     * Password = Base64(Shortcode + Passkey + Timestamp)
     */
    private generatePassword(timestamp: string): string {
        const str = mpesaConfig.shortcode + mpesaConfig.passkey + timestamp;
        return btoa(str);
    }

    /**
     * Generate timestamp in the format required by M-Pesa
     * Format: YYYYMMDDHHmmss
     */
    private generateTimestamp(): string {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const seconds = String(now.getSeconds()).padStart(2, '0');

        return `${year}${month}${day}${hours}${minutes}${seconds}`;
    }

    /**
     * Initiate STK Push (Lipa Na M-Pesa Online)
     * This triggers a push notification to the customer's phone
     * 
     * @param request Payment request details
     * @returns Checkout request ID for tracking the transaction
     */
    async initiateSTKPush(request: MpesaSTKPushRequest): Promise<MpesaSTKPushResponse> {
        const accessToken = await this.getAccessToken();
        const timestamp = this.generateTimestamp();
        const password = this.generatePassword(timestamp);
        const phoneNumber = formatPhoneNumber(request.phoneNumber);

        const payload = {
            BusinessShortCode: mpesaConfig.shortcode,
            Password: password,
            Timestamp: timestamp,
            TransactionType: 'CustomerPayBillOnline',
            Amount: Math.round(request.amount), // M-Pesa doesn't support decimals
            PartyA: phoneNumber, // Customer phone number
            PartyB: mpesaConfig.shortcode, // Paybill number
            PhoneNumber: phoneNumber,
            CallBackURL: mpesaConfig.callbackUrl,
            AccountReference: request.accountReference,
            TransactionDesc: request.transactionDesc,
        };

        try {
            prodConsole.log('[M-Pesa] Initiating STK Push:', {
                phone: phoneNumber,
                amount: payload.Amount,
                reference: request.accountReference,
            });

            const response = await fetch(getMpesaEndpoint('stkPush'), {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            });

            const data: MpesaSTKPushResponse = await response.json();

            if (data.ResponseCode !== '0') {
                prodConsole.error('[M-Pesa] STK Push failed:', data);
                throw new Error(data.ResponseDescription || 'STK Push request failed');
            }

            prodConsole.log('[M-Pesa] STK Push initiated successfully:', {
                checkoutRequestId: data.CheckoutRequestID,
                merchantRequestId: data.MerchantRequestID,
            });

            return data;
        } catch (error) {
            prodConsole.error('[M-Pesa] STK Push error:', error);
            throw error;
        }
    }

    /**
     * Query the status of an STK Push transaction
     * Use this to check if a payment was completed
     * 
     * @param checkoutRequestID The checkout request ID from initiateSTKPush
     * @returns Transaction status
     */
    async querySTKPush(checkoutRequestID: string): Promise<MpesaQueryResponse> {
        const accessToken = await this.getAccessToken();
        const timestamp = this.generateTimestamp();
        const password = this.generatePassword(timestamp);

        const payload: MpesaQueryRequest = {
            BusinessShortCode: mpesaConfig.shortcode,
            Password: password,
            Timestamp: timestamp,
            CheckoutRequestID: checkoutRequestID,
        };

        try {
            prodConsole.log('[M-Pesa] Querying STK Push status:', checkoutRequestID);

            const response = await fetch(getMpesaEndpoint('stkQuery'), {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            });

            const data: MpesaQueryResponse = await response.json();

            prodConsole.log('[M-Pesa] Query response:', {
                checkoutRequestId: checkoutRequestID,
                resultCode: data.ResultCode,
                resultDesc: data.ResultDesc,
            });

            return data;
        } catch (error) {
            prodConsole.error('[M-Pesa] Query error:', error);
            throw error;
        }
    }

    /**
     * Parse payment status from result code
     * 
     * @param resultCode M-Pesa result code
     * @returns Standardized payment status
     */
    parsePaymentStatus(resultCode: string): PaymentStatus['status'] {
        const code = parseInt(resultCode);

        switch (code) {
            case 0:
                return 'completed';
            case 1032: // Request cancelled by user
            case 1037: // Timeout - user didn't enter PIN
                return 'cancelled';
            case 1: // Insufficient balance
            case 2001: // Wrong PIN
                return 'failed';
            default:
                return 'pending';
        }
    }
}

/**
 * Singleton instance of M-Pesa client
 */
export const mpesaClient = new MpesaClient();
