import {
    PaymentGateway,
    PaymentRequest,
    PaymentResponse,
    PaymentStatusResponse,
    RefundResponse,
} from '../payment-gateway';
import { backendApi } from '@/lib/api/backendApi';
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
            amount: string;
            payment_reference: string | null;
            updated_at: string;
        } | null>(`/finance/payments/${transactionId}`);

        if (!payment) {
            // Try by payment_reference (Stripe payment intent ID)
            const { data: paymentByRef } = await backendApi.get<{
                id: string;
                status: string;
                amount: string;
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
     * Stripe refunds are disabled in this release.
     *
     * POST /payments/stripe/refund answers 404 RELEASE.OPERATION.DISABLED
     * (FR-028 refund-route disposition: no provider refund operation is
     * admitted). The portal never sends that request: it reports the disabled
     * state and points the operator at the ledger refund path (cash or bank),
     * so no caller can crash on a 404 and no manual ledger fact is fabricated
     * from a provider action.
     */
    async refund(_transactionId: string, _amount?: string): Promise<RefundResponse> {
        return {
            success: false,
            refundId: '',
            amount: "0.00",
            status: 'failed',
            code: 'RELEASE.OPERATION.DISABLED',
            message:
                'Stripe refunds are not available. Record the refund through a ledger refund request (cash or bank).',
        };
    }
}
