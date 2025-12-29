/**
 * MTN Mobile Money (MoMo) API Integration
 * 
 * Payment integration for MTN MoMo (Ghana, Uganda, Rwanda, Zambia, etc.)
 */

import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';

// Configuration
const MTN_SUBSCRIPTION_KEY = import.meta.env.VITE_MTN_SUBSCRIPTION_KEY || '';
const MTN_API_USER = import.meta.env.VITE_MTN_API_USER || '';
const MTN_API_KEY = import.meta.env.VITE_MTN_API_KEY || '';
const MTN_ENVIRONMENT = import.meta.env.VITE_MTN_ENVIRONMENT || 'sandbox'; // sandbox | production
const MTN_CALLBACK_URL = import.meta.env.VITE_MTN_CALLBACK_URL || '';

const MTN_BASE_URL =
    MTN_ENVIRONMENT === 'production'
        ? 'https://momoapi.mtn.com'
        : 'https://sandbox.momodeveloper.mtn.com';

export interface MTNPaymentRequest {
    amount: string;
    phoneNumber: string;
    externalId: string;
    payerMessage?: string;
    payeeNote?: string;
}

export interface MTNPaymentResponse {
    referenceId: string;
    status: string;
}

/**
 * Generate access token
 */
async function getMTNAccessToken(): Promise<string> {
    try {
        const auth = Buffer.from(`${MTN_API_USER}:${MTN_API_KEY}`).toString('base64');

        const response = await axios.post(
            `${MTN_BASE_URL}/collection/token/`,
            {},
            {
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Ocp-Apim-Subscription-Key': MTN_SUBSCRIPTION_KEY,
                },
            }
        );

        return response.data.access_token;
    } catch (error) {
        console.error('[MTN] Failed to get access token:', error);
        throw new Error('Failed to authenticate with MTN MoMo');
    }
}

/**
 * Request payment from customer
 */
export async function requestMTNPayment(request: MTNPaymentRequest): Promise<string> {
    try {
        const accessToken = await getMTNAccessToken();
        const referenceId = uuidv4();
        const phoneNumber = formatPhoneNumber(request.phoneNumber);

        await axios.post(
            `${MTN_BASE_URL}/collection/v1_0/requesttopay`,
            {
                amount: request.amount,
                currency: 'EUR', // Will be replaced based on country
                externalId: request.externalId,
                payer: {
                    partyIdType: 'MSISDN',
                    partyId: phoneNumber,
                },
                payerMessage: request.payerMessage || 'Payment for school fees',
                payeeNote: request.payeeNote || 'School fees payment',
            },
            {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'X-Reference-Id': referenceId,
                    'X-Target-Environment': MTN_ENVIRONMENT,
                    'Ocp-Apim-Subscription-Key': MTN_SUBSCRIPTION_KEY,
                    'X-Callback-Url': MTN_CALLBACK_URL,
                    'Content-Type': 'application/json',
                },
            }
        );

        return referenceId;
    } catch (error: unknown) {
        const axiosError = error as { response?: { data?: unknown } };
        console.error('[MTN] Payment request failed:', axiosError.response?.data || error);
        throw error;
    }
}

export interface MTNPaymentStatus {
    financialTransactionId?: string;
    externalId: string;
    amount: string;
    currency: string;
    status: 'PENDING' | 'SUCCESSFUL' | 'FAILED';
    reason?: string;
    payer?: {
        partyIdType: string;
        partyId: string;
    };
}

/**
 * Check payment status
 */
export async function checkMTNPaymentStatus(referenceId: string): Promise<MTNPaymentStatus> {
    try {
        const accessToken = await getMTNAccessToken();

        const response = await axios.get(
            `${MTN_BASE_URL}/collection/v1_0/requesttopay/${referenceId}`,
            {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'X-Target-Environment': MTN_ENVIRONMENT,
                    'Ocp-Apim-Subscription-Key': MTN_SUBSCRIPTION_KEY,
                },
            }
        );

        return response.data;
    } catch (error) {
        console.error('[MTN] Status check failed:', error);
        throw error;
    }
}

export interface MTNAccountBalance {
    availableBalance: string;
    currency: string;
}

/**
 * Get account balance
 */
export async function getMTNAccountBalance(): Promise<MTNAccountBalance> {
    try {
        const accessToken = await getMTNAccessToken();

        const response = await axios.get(
            `${MTN_BASE_URL}/collection/v1_0/account/balance`,
            {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'X-Target-Environment': MTN_ENVIRONMENT,
                    'Ocp-Apim-Subscription-Key': MTN_SUBSCRIPTION_KEY,
                },
            }
        );

        return response.data;
    } catch (error) {
        console.error('[MTN] Balance check failed:', error);
        throw error;
    }
}

/**
 * Format phone number for MTN
 */
function formatPhoneNumber(phone: string): string {
    // Remove all non-numeric characters
    let cleaned = phone.replace(/\D/g, '');

    // Add country code if missing
    const countryPrefixes: Record<string, string> = {
        '233': 'GH', // Ghana
        '256': 'UG', // Uganda
        '250': 'RW', // Rwanda
        '260': 'ZM', // Zambia
    };

    // If starts with 0, try to add country code
    if (cleaned.startsWith('0')) {
        cleaned = cleaned.substring(1);
        // For Ghana, add 233
        if (cleaned.length === 9) {
            cleaned = '233' + cleaned;
        }
    }

    return cleaned;
}

/**
 * Validate MTN phone number
 */
export function validateMTNPhone(phone: string): boolean {
    const cleaned = phone.replace(/\D/g, '');
    // Should start with valid country code and be appropriate length
    return cleaned.length >= 10 && cleaned.length <= 15;
}

/**
 * Initiate disbursement (send money to customer - for refunds)
 */
export async function inititateMTNDisbursement(request: {
    amount: string;
    phoneNumber: string;
    externalId: string;
    payeeNote?: string;
}): Promise<string> {
    try {
        const accessToken = await getMTNAccessToken();
        const referenceId = uuidv4();
        const phoneNumber = formatPhoneNumber(request.phoneNumber);

        await axios.post(
            `${MTN_BASE_URL}/disbursement/v1_0/transfer`,
            {
                amount: request.amount,
                currency: 'EUR',
                externalId: request.externalId,
                payee: {
                    partyIdType: 'MSISDN',
                    partyId: phoneNumber,
                },
                payeeNote: request.payeeNote || 'Refund from school',
            },
            {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'X-Reference-Id': referenceId,
                    'X-Target-Environment': MTN_ENVIRONMENT,
                    'Ocp-Apim-Subscription-Key': MTN_SUBSCRIPTION_KEY,
                    'X-Callback-Url': MTN_CALLBACK_URL,
                    'Content-Type': 'application/json',
                },
            }
        );

        return referenceId;
    } catch (error: unknown) {
        const axiosError = error as { response?: { data?: unknown } };
        console.error('[MTN] Disbursement failed:', axiosError.response?.data || error);
        throw error;
    }
}
