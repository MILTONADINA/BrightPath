/**
 * M-Pesa Daraja API Integration
 * 
 * Handles M-Pesa C2B and B2C payments
 */

import axios from 'axios';

// M-Pesa configuration (from environment)
const MPESA_CONSUMER_KEY = import.meta.env.VITE_MPESA_CONSUMER_KEY || '';
const MPESA_CONSUMER_SECRET = import.meta.env.VITE_MPESA_CONSUMER_SECRET || '';
const MPESA_ENVIRONMENT = import.meta.env.VITE_MPESA_ENVIRONMENT || 'sandbox'; // sandbox | production
const MPESA_SHORTCODE = import.meta.env.VITE_MPESA_SHORTCODE || '';
const MPESA_PASSKEY = import.meta.env.VITE_MPESA_PASSKEY || '';
const MPESA_INITIATOR_NAME = import.meta.env.VITE_MPESA_INITIATOR_NAME || '';
const MPESA_SECURITY_CREDENTIAL = import.meta.env.VITE_MPESA_SECURITY_CREDENTIAL || '';

// API endpoints
const MPESA_BASE_URL =
    MPESA_ENVIRONMENT === 'production'
        ? 'https://api.safaricom.co.ke'
        : 'https://sandbox.safaricom.co.ke';

/**
 * Generate M-Pesa access token
 */
async function getAccessToken(): Promise<string> {
    const auth = Buffer.from(`${MPESA_CONSUMER_KEY}:${MPESA_CONSUMER_SECRET}`).toString('base64');

    const response = await axios.get(`${MPESA_BASE_URL}/oauth/v1/generate?grant_type=client_credentials`, {
        headers: {
            Authorization: `Basic ${auth}`,
        },
    });

    return response.data.access_token;
}

/**
 * Generate timestamp for M-Pesa API
 */
function generateTimestamp(): string {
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
 * Generate password for STK Push
 */
function generatePassword(timestamp: string): string {
    const data = `${MPESA_SHORTCODE}${MPESA_PASSKEY}${timestamp}`;
    return Buffer.from(data).toString('base64');
}

export interface STKPushRequest {
    phoneNumber: string; // Format: 254XXXXXXXXX
    amount: number;
    accountReference: string; // Invoice number or student ID
    transactionDesc: string;
    callbackUrl: string;
}

export interface STKPushResponse {
    MerchantRequestID: string;
    CheckoutRequestID: string;
    ResponseCode: string;
    ResponseDescription: string;
    CustomerMessage: string;
}

/**
 * Initiate STK Push (Lipa Na M-Pesa Online)
 */
export async function initiateSTKPush(request: STKPushRequest): Promise<STKPushResponse> {
    try {
        const accessToken = await getAccessToken();
        const timestamp = generateTimestamp();
        const password = generatePassword(timestamp);

        const response = await axios.post(
            `${MPESA_BASE_URL}/mpesa/stkpush/v1/processrequest`,
            {
                BusinessShortCode: MPESA_SHORTCODE,
                Password: password,
                Timestamp: timestamp,
                TransactionType: 'CustomerPayBillOnline',
                Amount: Math.floor(request.amount), // Must be integer
                PartyA: request.phoneNumber,
                PartyB: MPESA_SHORTCODE,
                PhoneNumber: request.phoneNumber,
                CallBackURL: request.callbackUrl,
                AccountReference: request.accountReference,
                TransactionDesc: request.transactionDesc,
            },
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                },
            }
        );

        return response.data;
    } catch (error) {
        console.error('[M-Pesa] STK Push failed:', error);
        throw error;
    }
}

export interface STKPushQueryRequest {
    checkoutRequestID: string;
}

export interface STKQueryResponse {
    ResponseCode: string;
    ResponseDescription: string;
    MerchantRequestID: string;
    CheckoutRequestID: string;
    ResultCode: string;
    ResultDesc: string;
}

/**
 * Query STK Push payment status
 */
export async function querySTKPushStatus(request: STKPushQueryRequest): Promise<STKQueryResponse> {
    try {
        const accessToken = await getAccessToken();
        const timestamp = generateTimestamp();
        const password = generatePassword(timestamp);

        const response = await axios.post(
            `${MPESA_BASE_URL}/mpesa/stkpushquery/v1/query`,
            {
                BusinessShortCode: MPESA_SHORTCODE,
                Password: password,
                Timestamp: timestamp,
                CheckoutRequestID: request.checkoutRequestID,
            },
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                },
            }
        );

        return response.data;
    } catch (error) {
        console.error('[M-Pesa] STK Push query failed:', error);
        throw error;
    }
}

export interface B2CRequest {
    phoneNumber: string;
    amount: number;
    occasion: string;
    remarks: string;
}

/**
 * B2C Payment (Business to Customer)
 * Used for refunds, scholarships, etc.
 */
export interface B2CResponse {
    ConversationID: string;
    OriginatorConversationID: string;
    ResponseCode: string;
    ResponseDescription: string;
}

export async function initiateB2CPayment(request: B2CRequest): Promise<B2CResponse> {
    try {
        const accessToken = await getAccessToken();

        const response = await axios.post(
            `${MPESA_BASE_URL}/mpesa/b2c/v1/paymentrequest`,
            {
                InitiatorName: MPESA_INITIATOR_NAME,
                SecurityCredential: MPESA_SECURITY_CREDENTIAL,
                CommandID: 'BusinessPayment',
                Amount: Math.floor(request.amount),
                PartyA: MPESA_SHORTCODE,
                PartyB: request.phoneNumber,
                Remarks: request.remarks,
                QueueTimeOutURL: `${window.location.origin}/api/mpesa/b2c/timeout`,
                ResultURL: `${window.location.origin}/api/mpesa/b2c/result`,
                Occasion: request.occasion,
            },
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                },
            }
        );

        return response.data;
    } catch (error) {
        console.error('[M-Pesa] B2C payment failed:', error);
        throw error;
    }
}

/**
 * Validate M-Pesa phone number
 */
export function validateMpesaPhone(phone: string): boolean {
    // Must start with 254 and be 12 digits
    const regex = /^254[0-9]{9}$/;
    return regex.test(phone);
}

/**
 * Format phone number to M-Pesa format
 */
export function formatPhoneNumberForMpesa(phone: string): string {
    // Remove spaces, dashes, and plus
    let cleaned = phone.replace(/[\s\-+]/g, '');

    // If starts with 0, replace with 254
    if (cleaned.startsWith('0')) {
        cleaned = '254' + cleaned.substring(1);
    }

    // If starts with +254, remove +
    if (cleaned.startsWith('+254')) {
        cleaned = cleaned.substring(1);
    }

    return cleaned;
}

/**
 * Parse M-Pesa callback
 */
export interface MpesaCallback {
    MerchantRequestID: string;
    CheckoutRequestID: string;
    ResultCode: number;
    ResultDesc: string;
    CallbackMetadata?: {
        Item: Array<{
            Name: string;
            Value: string | number;
        }>;
    };
}

export function parseMpesaCallback(callback: MpesaCallback): {
    success: boolean;
    amount?: number;
    mpesaReceiptNumber?: string;
    transactionDate?: string;
    phoneNumber?: string;
    error?: string;
} {
    if (callback.ResultCode !== 0) {
        return {
            success: false,
            error: callback.ResultDesc,
        };
    }

    const metadata = callback.CallbackMetadata?.Item || [];
    const getMetadataValue = (name: string) =>
        metadata.find(item => item.Name === name)?.Value;

    return {
        success: true,
        amount: getMetadataValue('Amount'),
        mpesaReceiptNumber: getMetadataValue('MpesaReceiptNumber'),
        transactionDate: getMetadataValue('TransactionDate'),
        phoneNumber: getMetadataValue('PhoneNumber'),
    };
}
