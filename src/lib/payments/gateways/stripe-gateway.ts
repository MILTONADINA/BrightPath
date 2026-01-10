import {
    PaymentGateway,
    PaymentRequest,
    PaymentResponse,
    PaymentStatusResponse,
    RefundResponse,
} from '../payment-gateway';
import { supabase } from '@/integrations/supabase/client';
import { Json } from '@/types/database.types';

/**
 * Stripe Payment Gateway Implementation
 * Uses Supabase Edge Functions for server-side Stripe API calls
 */
export class StripeGateway implements PaymentGateway {
    /**
     * Initiate a Stripe payment via Payment Intent
     * Calls the create-stripe-payment-intent Edge Function
     */
    async initiatePayment(request: PaymentRequest): Promise<PaymentResponse> {
        try {
            const { data, error } = await supabase.functions.invoke('create-stripe-payment-intent', {
                body: {
                    amount: request.amount,
                    currency: request.currency || 'usd',
                    invoice_id: request.metadata?.invoiceId ? String(request.metadata.invoiceId) : undefined,
                    customer_email: request.email,
                    metadata: {
                        reference: request.reference,
                        description: request.description,
                        studentId: request.metadata?.studentId,
                    },
                },
            });

            if (error) {
                return {
                    success: false,
                    transactionId: '',
                    status: 'failed',
                    message: error.message || 'Failed to create payment intent',
                };
            }

            // Edge function returns payment_intent_id and client_secret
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
     * Check payment status from database
     */
    async checkStatus(transactionId: string): Promise<PaymentStatusResponse> {
        const { data: payment, error } = await supabase
            .from('payments')
            .select('id, status, amount, payment_reference, updated_at')
            .eq('id', transactionId)
            .single();

        if (error || !payment) {
            // Try by payment_reference (Stripe payment intent ID)
            const { data: paymentByRef, error: refError } = await supabase
                .from('payments')
                .select('id, status, amount, payment_reference, updated_at')
                .eq('payment_reference', transactionId)
                .single();

            if (refError || !paymentByRef) {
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
        const { data: payment, error: fetchError } = await supabase
            .from('payments')
            .select('id, amount, payment_reference, metadata, status')
            .eq('id', transactionId)
            .single();

        if (fetchError || !payment) {
            return {
                success: false,
                refundId: '',
                amount: 0,
                status: 'failed',
            };
        }

        const refundAmount = amount || payment.amount;

        // Try to call refund Edge Function if available
        try {
            const { data, error } = await supabase.functions.invoke('create-stripe-refund', {
                body: {
                    payment_intent_id: payment.payment_reference,
                    amount: refundAmount,
                },
            });

            if (!error && data?.success) {
                // Update payment status
                const currentMetadata = (payment.metadata && typeof payment.metadata === 'object') 
                    ? payment.metadata as Record<string, Json>
                    : {};
                    
                await supabase
                    .from('payments')
                    .update({
                        status: 'refunded',
                        metadata: {
                            ...currentMetadata,
                            refund_id: data.refund_id,
                            refund_amount: refundAmount,
                            refunded_at: new Date().toISOString(),
                        },
                    })
                    .eq('id', transactionId);

                return {
                    success: true,
                    refundId: data.refund_id,
                    amount: refundAmount,
                    status: 'completed',
                };
            }
        } catch {
            // Edge function doesn't exist, fall back to manual refund request
        }

        // Fallback: Mark as refund_requested for manual processing
        const currentMetadata = (payment.metadata && typeof payment.metadata === 'object') 
            ? payment.metadata as Record<string, Json>
            : {};
            
        const { error: updateError } = await supabase
            .from('payments')
            .update({
                status: 'refund_requested',
                metadata: {
                    ...currentMetadata,
                    refund_amount: refundAmount,
                    refund_requested_at: new Date().toISOString(),
                },
            })
            .eq('id', transactionId);

        if (updateError) {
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
