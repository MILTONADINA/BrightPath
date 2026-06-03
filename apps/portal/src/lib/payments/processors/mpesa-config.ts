import { MpesaConfig } from './mpesa-types';

/**
 * M-Pesa Configuration
 * Environment variables should be set in .env file
 */
export const mpesaConfig: MpesaConfig = {
    consumerKey: import.meta.env.VITE_MPESA_CONSUMER_KEY || '',
    consumerSecret: import.meta.env.VITE_MPESA_CONSUMER_SECRET || '',
    passkey: import.meta.env.VITE_MPESA_PASSKEY || '',
    shortcode: import.meta.env.VITE_MPESA_SHORTCODE || '',
    environment: (import.meta.env.VITE_MPESA_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
    callbackUrl: import.meta.env.VITE_MPESA_CALLBACK_URL || 'https://brightpath-1-8lx7.onrender.com/api/v1/webhooks/mpesa',
};

/**
 * M-Pesa API endpoints
 */
export const MPESA_ENDPOINTS = {
    sandbox: {
        oauth: 'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
        stkPush: 'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
        stkQuery: 'https://sandbox.safaricom.co.ke/mpesa/stkpushquery/v1/query',
    },
    production: {
        oauth: 'https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
        stkPush: 'https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
        stkQuery: 'https://api.safaricom.co.ke/mpesa/stkpushquery/v1/query',
    },
};

/**
 * Get the appropriate endpoint based on environment
 */
export function getMpesaEndpoint(endpoint: keyof typeof MPESA_ENDPOINTS.sandbox): string {
    return MPESA_ENDPOINTS[mpesaConfig.environment][endpoint];
}

/**
 * Validate M-Pesa configuration
 */
export function validateMpesaConfig(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!mpesaConfig.consumerKey) {
        errors.push('VITE_MPESA_CONSUMER_KEY is required');
    }
    if (!mpesaConfig.consumerSecret) {
        errors.push('VITE_MPESA_CONSUMER_SECRET is required');
    }
    if (!mpesaConfig.passkey) {
        errors.push('VITE_MPESA_PASSKEY is required');
    }
    if (!mpesaConfig.shortcode) {
        errors.push('VITE_MPESA_SHORTCODE is required');
    }
    if (!mpesaConfig.callbackUrl) {
        errors.push('VITE_MPESA_CALLBACK_URL is required');
    }

    return {
        valid: errors.length === 0,
        errors,
    };
}

/**
 * Phone number formatting for M-Pesa
 * Converts various formats to 254XXXXXXXXX (Kenya format)
 */
export function formatPhoneNumber(phone: string): string {
    // Remove all non-digits
    const cleaned = phone.replace(/\D/g, '');

    // If starts with 0, replace with 254
    if (cleaned.startsWith('0')) {
        return '254' + cleaned.substring(1);
    }

    // If starts with +254, remove the +
    if (cleaned.startsWith('254')) {
        return cleaned;
    }

    // If 9 digits, assume Kenya and prepend 254
    if (cleaned.length === 9) {
        return '254' + cleaned;
    }

    // Return as is if already in correct format
    return cleaned;
}
