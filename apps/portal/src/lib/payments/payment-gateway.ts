/**
 * Unified Payment Gateway Interface
 * Abstracts different payment providers (M-Pesa, Airtel Money, MTN MoMo, Stripe)
 */

export interface PaymentGateway {
    /**
     * Initiate a payment
     */
    initiatePayment(request: PaymentRequest): Promise<PaymentResponse>;

    /**
     * Check payment status
     */
    checkStatus(transactionId: string): Promise<PaymentStatusResponse>;

    /**
     * Process webhook callback (if applicable)
     */
    handleCallback?(payload: Record<string, unknown>): Promise<void>;

    /**
     * Refund a payment (if supported)
     */
    refund?(transactionId: string, amount?: string): Promise<RefundResponse>;
}

export interface PaymentRequest {
    amount: string;
    currency: string;
    phoneNumber?: string; // For mobile money
    email?: string; // For card payments
    reference: string; // Invoice number or payment reference
    description: string;
    metadata?: Record<string, unknown>;
}

export interface PaymentResponse {
    success: boolean;
    transactionId: string;
    status: 'pending' | 'completed' | 'failed';
    message?: string;
    providerReference?: string; // Provider-specific reference
    requiresAction?: boolean; // e.g., customer needs to enter PIN
    actionUrl?: string; // URL for customer action
}

export interface PaymentStatusResponse {
    transactionId: string;
    status: 'pending' | 'completed' | 'failed' | 'cancelled';
    amount?: string;
    currency?: string;
    paidAt?: Date;
    providerReference?: string;
    failureReason?: string;
}

export interface RefundResponse {
    success: boolean;
    refundId: string;
    amount: string;
    status: 'pending' | 'completed' | 'failed';
    /** Stable reason code, e.g. RELEASE.OPERATION.DISABLED. */
    code?: string;
    /** Clear message a screen can render; never a provider payload. */
    message?: string;
}

/**
 * Payment provider enumeration
 */
export enum PaymentProvider {
    MPESA = 'mpesa',
    AIRTEL_MONEY = 'airtel_money',
    MTN_MOMO = 'mtn_momo',
    STRIPE = 'stripe',
    CASH = 'cash',
    BANK_TRANSFER = 'bank_transfer',
    CHEQUE = 'cheque',
}

/**
 * Currency codes supported
 */
export enum Currency {
    KES = 'KES', // Kenya Shillings
    UGX = 'UGX', // Uganda Shillings
    TZS = 'TZS', // Tanzania Shillings
    NGN = 'NGN', // Nigerian Naira
    GHS = 'GHS', // Ghanaian Cedi
    ZAR = 'ZAR', // South African Rand
    USD = 'USD', // US Dollars
}

/**
 * Payment gateway factory
 * Returns the appropriate gateway based on provider
 */
export function getPaymentGateway(provider: PaymentProvider): PaymentGateway {
    switch (provider) {
        case PaymentProvider.MPESA:
            return new MpesaGateway();
        case PaymentProvider.AIRTEL_MONEY:
            return new AirtelMoneyGateway();
        case PaymentProvider.MTN_MOMO:
            return new MtnMomoGateway();
        case PaymentProvider.STRIPE:
            return new StripeGateway();
        default:
            throw new Error(`Unsupported payment provider: ${provider}`);
    }
}

/**
 * Detect appropriate payment provider based on phone number
 */
export function detectProvider(phoneNumber: string, country?: string): PaymentProvider {
    const cleaned = phoneNumber.replace(/\D/g, '');

    // Kenya (254) - M-Pesa dominant
    if (cleaned.startsWith('254') || country === 'KE') {
        return PaymentProvider.MPESA;
    }

    // Uganda (256) - Airtel Money & MTN
    if (cleaned.startsWith('256') || country === 'UG') {
        // Could be refined based on network prefix
        return PaymentProvider.AIRTEL_MONEY;
    }

    // Tanzania (255) - M-Pesa & Airtel
    if (cleaned.startsWith('255') || country === 'TZ') {
        return PaymentProvider.MPESA;
    }

    // Nigeria (234) - MTN dominant
    if (cleaned.startsWith('234') || country === 'NG') {
        return PaymentProvider.MTN_MOMO;
    }

    // Ghana (233) - MTN & Airtel
    if (cleaned.startsWith('233') || country === 'GH') {
        return PaymentProvider.MTN_MOMO;
    }

    // Default to Stripe for cards
    return PaymentProvider.STRIPE;
}

// Import gateway implementations
import { MpesaGateway } from './gateways/mpesa-gateway';
import { AirtelMoneyGateway } from './gateways/airtel-gateway';
import { MtnMomoGateway } from './gateways/mtn-gateway';
import { StripeGateway } from './gateways/stripe-gateway';
