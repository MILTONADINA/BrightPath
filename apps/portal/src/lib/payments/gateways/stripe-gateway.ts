import {
    PaymentGateway,
    PaymentRequest,
    PaymentResponse,
    PaymentStatusResponse,
    RefundResponse,
} from '../payment-gateway';
import { backendApi } from '@/lib/api/backendApi';
import {
    completeStripeRefundOperation,
    stripeRefundOperationId,
} from '../stripe-refund-operation';
import { toExactMoneyString } from '@/lib/exact-money';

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
                // INV-MONEY-002: StripeIntentDto.amount is @IsExactMoney — an
                // exact decimal string. A number 400s; a rounded float would
                // charge the wrong money.
                amount: toExactMoneyString(request.amount),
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
        // payments.amount is Decimal(15,2) — it arrives as a JSON STRING on the
        // wire; only a client that never floats it stays exact.
        const { data: payment } = await backendApi.get<{
            id: string;
            amount: number | string;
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

        // StripeRefundDto.amount is an optional @IsExactMoney string.
        const refundAmount = toExactMoneyString(amount ?? payment.amount);
        const operationId = stripeRefundOperationId(transactionId, Number(refundAmount));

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
            }, {
                headers: { 'Idempotency-Key': operationId },
            });

            if (data?.refund_id) {
                if (data.status !== 'pending') {
                    completeStripeRefundOperation(transactionId, Number(refundAmount));
                }
                return {
                    success: data.success,
                    refundId: data.refund_id,
                    amount: Number(refundAmount),
                    status: data.status,
                };
            }
            completeStripeRefundOperation(transactionId, Number(refundAmount));
            return {
                success: false,
                refundId: '',
                amount: 0,
                status: 'failed',
            };
        } catch (error: unknown) {
            const responseStatus = (
                error as { response?: { status?: number } }
            )?.response?.status;
            if (responseStatus !== undefined && responseStatus < 500) {
                completeStripeRefundOperation(transactionId, Number(refundAmount));
                return {
                    success: false,
                    refundId: '',
                    amount: 0,
                    status: 'failed',
                };
            }
            // No response (or a 5xx) is ambiguous: Stripe may have accepted the
            // refund. Keep this operation id so the user's next retry asks Stripe
            // for the original result instead of moving the same money twice.
            return {
                success: false,
                refundId: `refund_operation_${operationId}`,
                amount: Number(refundAmount),
                status: 'pending',
            };
        }
    }
}
