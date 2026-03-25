/**
 * Airtel Money API Integration
 * 
 * Payment integration for Airtel Money (Kenya, Uganda, Tanzania, Rwanda)
 */

import axios from 'axios';
import { supabase } from '@/integrations/supabase/client';
import { prodConsole } from "@/lib/production-logger";

// Configuration
const AIRTEL_CLIENT_ID = import.meta.env.VITE_AIRTEL_CLIENT_ID || '';
const AIRTEL_CLIENT_SECRET = import.meta.env.VITE_AIRTEL_CLIENT_SECRET || '';
const AIRTEL_ENVIRONMENT = import.meta.env.VITE_AIRTEL_ENVIRONMENT || 'sandbox'; // sandbox | production
const AIRTEL_COUNTRY = import.meta.env.VITE_AIRTEL_COUNTRY || 'KE'; // KE, UG, TZ, RW

const AIRTEL_BASE_URL =
    AIRTEL_ENVIRONMENT === 'production'
        ? `https://openapiuat.airtel.africa`
        : `https://openapiuat.airtel.africa`; // Sandbox and UAT use same base

export interface AirtelPaymentRequest {
    amount: number;
    phoneNumber: string;
    referenceId: string;
    description?: string;
}

export interface AirtelPaymentResponse {
    data: {
        transaction: {
            id: string;
            status: string;
        };
    };
    status: {
        code: string;
        message: string;
        result_code: string;
        success: boolean;
    };
}

export interface AirtelPaymentStatus {
    data: {
        transaction: {
            id: string;
            status: string;
        };
    };
    status: {
        code: string;
        message: string;
        result_code: string;
        success: boolean;
    };
}

/**
 * Get OAuth token for Airtel Money API
 */
async function getAirtelAccessToken(): Promise<string> {
    try {
        const response = await axios.post(
            `${AIRTEL_BASE_URL}/auth/oauth2/token`,
            {
                client_id: AIRTEL_CLIENT_ID,
                client_secret: AIRTEL_CLIENT_SECRET,
                grant_type: 'client_credentials',
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                },
            }
        );

        return response.data.access_token;
    } catch (error) {
        prodConsole.error('[Airtel] Failed to get access token:', error);
        throw new Error('Failed to authenticate with Airtel Money');
    }
}

/**
 * Initiate payment request (Push to phone)
 */
export async function initiateAirtelPayment(request: AirtelPaymentRequest): Promise<AirtelPaymentResponse> {
    try {
        const accessToken = await getAirtelAccessToken();
        const phoneNumber = formatPhoneNumber(request.phoneNumber);

        const response = await axios.post(
            `${AIRTEL_BASE_URL}/merchant/v1/payments/`,
            {
                reference: request.referenceId,
                subscriber: {
                    country: AIRTEL_COUNTRY,
                    currency: getCurrency(AIRTEL_COUNTRY),
                    msisdn: phoneNumber,
                },
                transaction: {
                    amount: request.amount,
                    country: AIRTEL_COUNTRY,
                    currency: getCurrency(AIRTEL_COUNTRY),
                    id: request.referenceId,
                },
            },
            {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                    'X-Country': AIRTEL_COUNTRY,
                    'X-Currency': getCurrency(AIRTEL_COUNTRY),
                },
            }
        );

        return response.data;
    } catch (error: unknown) {
        const axiosError = error as { response?: { data?: unknown } };
        prodConsole.error('[Airtel] Payment initiation failed:', axiosError.response?.data || error);
        throw error;
    }
}

/**
 * Check payment status
 */
export async function checkAirtelPaymentStatus(transactionId: string): Promise<AirtelPaymentStatus> {
    try {
        const accessToken = await getAirtelAccessToken();

        const response = await axios.get(
            `${AIRTEL_BASE_URL}/standard/v1/payments/${transactionId}`,
            {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'X-Country': AIRTEL_COUNTRY,
                    'X-Currency': getCurrency(AIRTEL_COUNTRY),
                },
            }
        );

        return response.data;
    } catch (error) {
        prodConsole.error('[Airtel] Status check failed:', error);
        throw error;
    }
}

/**
 * Format phone number for Airtel Money
 */
function formatPhoneNumber(phone: string): string {
    // Remove all non-numeric characters
    let cleaned = phone.replace(/\D/g, '');

    // Remove leading zeros
    if (cleaned.startsWith('0')) {
        cleaned = cleaned.substring(1);
    }

    // Remove country code if present
    if (cleaned.startsWith('254')) cleaned = cleaned.substring(3); // Kenya
    if (cleaned.startsWith('256')) cleaned = cleaned.substring(3); // Uganda
    if (cleaned.startsWith('255')) cleaned = cleaned.substring(3); // Tanzania
    if (cleaned.startsWith('250')) cleaned = cleaned.substring(3); // Rwanda

    return cleaned;
}

/**
 * Get currency code by country
 */
function getCurrency(countryCode: string): string {
    const currencyMap: Record<string, string> = {
        KE: 'KES', // Kenya
        UG: 'UGX', // Uganda
        TZ: 'TZS', // Tanzania
        RW: 'RWF', // Rwanda
        NG: 'NGN', // Nigeria
    };

    return currencyMap[countryCode] || 'KES';
}

/**
 * Validate phone number for Airtel
 */
export function validateAirtelPhone(phone: string): boolean {
    const cleaned = phone.replace(/\D/g, '');
    // Should be 9-10 digits after cleaning
    return cleaned.length >= 9 && cleaned.length <= 12;
}
