import {
    PaymentGateway,
    PaymentRequest,
    PaymentResponse,
    PaymentStatusResponse,
    RefundResponse,
} from '../payment-gateway';
import { backendApi } from '@/lib/api/backendApi';

/**
 * Stripe Payment Gateway Implementation
 * Uses backend API which proxies to Stripe API calls
 */
export class StripeGateway implements PaymentGateway {
    /**
     * Initiate a Stripe payment via Payment Intent
     * Calls the backend endpoint which creates a Stripe Payment Intent
     */
    async initiatePayment(request: PaymentRequest): Promise<PaymentResponse> {
        try {
            const { data } = await backendApi.post<{
                payment_intent_id: string;
                client_secret: string;
                simulation?: boolean;
            }>('/finance/stripe/create-intent', {
                amount: request.amount,
                currency: request.currency || 'usd',
                invoice_id: request.metadata?.invoiceId ? String(request.metadata.invoiceId) : undefined,
                customer_email: request.email,
                metadata: {
                    reference: request.reference,
                    description: request.description,
                    studentId: request.metadata?.studentId,
                },
            });

            // Backend returns payment_intent_id and client_secret
            return {
                success: true,
                transactionId: data.payment_intent_id,
                status: 'pending',
                providerReference: data.payment_intent_id,
                requiresAction: true, // Frontend needs to confirm with Stripe.js
                actionUrl: data.client_secret, // Client secret for Stripe.js confirmation
                message: data.simulation ? 'Payment simulated (no Stripe key configured)' : 'Payment intent created',
            };
        } catch (error) {
            return {
                success: false,
                transactionId: '',
                status: 'failed',
                message: error instanceof Error ? error.message : 'Payment initiation failed',
            };
        }
    }

    /**
     * Check payment status from database via backend API
     */
    async checkStatus(transactionId: string): Promise<PaymentStatusResponse> {
        const { data: payment } = await backendApi.get<{
            id: string;
            status: string;
            amount: number;
            payment_reference: string | null;
            updated_at: string;
        } | null>(`/finance/payments/${transactionId}`);

        if (!payment) {
            // Try by payment_reference (Stripe payment intent ID)
            const { data: paymentByRef } = await backendApi.get<{
                id: string;
                status: string;
                amount: number;
                payment_reference: string | null;
                updated_at: string;
            } | null>(`/payments/by-reference/${transactionId}`);

            if (!paymentByRef) {
                throw new Error('Payment not found');
            }

            return {
                transactionId: paymentByRef.id,
                status: paymentByRef.status as PaymentStatusResponse['status'],
                amount: paymentByRef.amount,
                currency: 'USD',
                providerReference: paymentByRef.payment_reference || undefined,
                paidAt: paymentByRef.status === 'completed' ? new Date(paymentByRef.updated_at) : undefined,
            };
        }

        return {
            transactionId,
            status: payment.status as PaymentStatusResponse['status'],
            amount: payment.amount,
            currency: 'USD',
            providerReference: payment.payment_reference || undefined,
            paidAt: payment.status === 'completed' ? new Date(payment.updated_at) : undefined,
        };
    }

    /**
     * Request a refund for a Stripe payment
     * Updates payment status and can be processed via webhook or manually
     */
    async refund(transactionId: string, amount?: number): Promise<RefundResponse> {
        // Get the original payment
        const { data: payment } = await backendApi.get<{
            id: string;
            amount: number;
            payment_reference: string | null;
            metadata: Record<string, unknown> | null;
            status: string;
        } | null>(`/finance/payments/${transactionId}`);

        if (!payment) {
            return {
                success: false,
                refundId: '',
                amount: 0,
                status: 'failed',
            };
        }

        const refundAmount = amount || payment.amount;

        // Try to call backend refund endpoint
        try {
            const { data } = await backendApi.post<{
                success: boolean;
                refund_id: string;
                status: 'pending' | 'completed' | 'failed';
                failure_reason?: string;
            }>('/payments/stripe/refund', {
                payment_intent_id: payment.payment_reference,
                amount: refundAmount,
                transactionId,
            });

            if (data?.refund_id) {
                return {
                    success: data.success,
                    refundId: data.refund_id,
                    amount: refundAmount,
                    status: data.status,
                };
            }
        } catch {
            // Refund endpoint not available, fall back to manual refund request
        }

        // Fallback: Mark as refund_requested for manual processing
        try {
            await backendApi.patch(`/finance/payments/${transactionId}`, {
                status: 'refund_requested',
                metadata: {
                    ...(payment.metadata || {}),
                    refund_amount: refundAmount,
                    refund_requested_at: new Date().toISOString(),
                },
            });
        } catch {
            return {
                success: false,
                refundId: '',
                amount: 0,
                status: 'failed',
            };
        }

        return {
            success: true,
            refundId: `refund_request_${transactionId}`,
            amount: refundAmount,
            status: 'pending', // Pending manual processing
        };
    }
}
