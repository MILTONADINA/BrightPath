/**
 * Payment Webhook Handlers
 * 
 * Process payment callbacks from various providers
 */

import { supabase } from '@/integrations/supabase/client';
import { parseMpesaCallback, type MpesaCallback } from './mpesa';

/**
 * Handle M-Pesa STK Push callback
 */
export async function handleMpesaCallback(callback: MpesaCallback): Promise<void> {
    try {
        const parsed = parseMpesaCallback(callback);

        // Find pending payment by CheckoutRequestID
        const { data: pendingPayment } = await supabase
            .from('payments')
            .select('*')
            .eq('payment_reference', callback.CheckoutRequestID)
            .eq('status', 'pending')
            .single();

        if (!pendingPayment) {
            console.warn('[Payment Webhook] No pending payment found for:', callback.CheckoutRequestID);
            return;
        }

        if (parsed.success) {
            // Update payment as completed
            await supabase
                .from('payments')
                .update({
                    status: 'completed',
                    metadata: {
                        ...pendingPayment.metadata,
                        mpesaReceiptNumber: parsed.mpesaReceiptNumber,
                        transactionDate: parsed.transactionDate,
                        phoneNumber: parsed.phoneNumber,
                    },
                })
                .eq('id', pendingPayment.id);

            // If linked to invoice, allocate payment
            if (pendingPayment.invoice_id) {
                await supabase
                    .from('payment_allocations')
                    .insert({
                        payment_id: pendingPayment.id,
                        invoice_id: pendingPayment.invoice_id,
                        amount: pendingPayment.amount,
                    });

                // Update invoice amount_paid
                const { data: invoice } = await supabase
                    .from('invoices')
                    .select('amount_paid, total_amount')
                    .eq('id', pendingPayment.invoice_id)
                    .single();

                if (invoice) {
                    const newAmountPaid = invoice.amount_paid + pendingPayment.amount;
                    const newStatus = newAmountPaid >= invoice.total_amount ? 'paid' : 'partially_paid';

                    await supabase
                        .from('invoices')
                        .update({
                            amount_paid: newAmountPaid,
                            status: newStatus,
                        })
                        .eq('id', pendingPayment.invoice_id);
                }
            }

            // Create notification for student/parent
            await supabase.from('notifications').insert({
                user_id: pendingPayment.student_id, // Assuming student_id maps to user
                title: 'Payment Received',
                message: `Payment of KES ${pendingPayment.amount} received successfully. Receipt: ${parsed.mpesaReceiptNumber}`,
                type: 'payment',
            });

            // M-Pesa payment completed successfully
        } else {
            // Mark payment as failed
            await supabase
                .from('payments')
                .update({
                    status: 'failed',
                    metadata: {
                        ...pendingPayment.metadata,
                        error: parsed.error,
                    },
                })
                .eq('id', pendingPayment.id);

            console.error('[Payment Webhook] M-Pesa payment failed:', parsed.error);
        }
    } catch (error) {
        console.error('[Payment Webhook] Error processing M-Pesa callback:', error);
        throw error;
    }
}

/**
 * Airtel Money callback data structure
 */
interface AirtelCallback {
    transaction?: {
        id: string;
        status: string;
        message?: string;
        airtel_money_id?: string;
    };
}

/**
 * Handle Airtel Money callback
 */
export async function handleAirtelMoneyCallback(data: AirtelCallback): Promise<void> {
    try {
        const transactionId = data.transaction?.id;
        const status = data.transaction?.status;
        
        if (!transactionId) {
            console.warn('[Payment Webhook] Airtel callback missing transaction ID');
            return;
        }

        // Find pending payment by transaction reference
        const { data: pendingPayment } = await supabase
            .from('payments')
            .select('*')
            .eq('payment_reference', transactionId)
            .eq('status', 'pending')
            .single();

        if (!pendingPayment) {
            console.warn('[Payment Webhook] No pending payment found for Airtel txn:', transactionId);
            return;
        }

        if (status === 'SUCCESS' || status === 'TS') {
            // Update payment as completed
            await supabase
                .from('payments')
                .update({
                    status: 'completed',
                    metadata: {
                        ...pendingPayment.metadata,
                        airtelMoneyId: data.transaction?.airtel_money_id,
                        transactionDate: new Date().toISOString(),
                    },
                })
                .eq('id', pendingPayment.id);

            // Allocate to invoice if applicable
            if (pendingPayment.invoice_id) {
                await supabase
                    .from('payment_allocations')
                    .insert({
                        payment_id: pendingPayment.id,
                        invoice_id: pendingPayment.invoice_id,
                        amount: pendingPayment.amount,
                    });

                // Update invoice amount_paid
                const { data: invoice } = await supabase
                    .from('invoices')
                    .select('amount_paid, total_amount')
                    .eq('id', pendingPayment.invoice_id)
                    .single();

                if (invoice) {
                    const newAmountPaid = invoice.amount_paid + pendingPayment.amount;
                    const newStatus = newAmountPaid >= invoice.total_amount ? 'paid' : 'partially_paid';

                    await supabase
                        .from('invoices')
                        .update({
                            amount_paid: newAmountPaid,
                            status: newStatus,
                        })
                        .eq('id', pendingPayment.invoice_id);
                }
            }

            // Create notification
            await supabase.from('notifications').insert({
                user_id: pendingPayment.student_id,
                title: 'Payment Received',
                message: `Airtel Money payment of ${pendingPayment.amount} received successfully.`,
                type: 'payment',
            });
        } else {
            // Mark payment as failed
            await supabase
                .from('payments')
                .update({
                    status: 'failed',
                    metadata: {
                        ...pendingPayment.metadata,
                        error: data.transaction?.message || 'Payment failed',
                    },
                })
                .eq('id', pendingPayment.id);

            console.error('[Payment Webhook] Airtel payment failed:', data.transaction?.message);
        }
    } catch (error) {
        console.error('[Payment Webhook] Error processing Airtel callback:', error);
        throw error;
    }
}

/**
 * MTN MoMo callback data structure
 */
interface MTNCallback {
    referenceId?: string;
    externalId?: string;
    status: string;
    reason?: string;
    financialTransactionId?: string;
}

/**
 * Handle MTN MoMo callback
 */
export async function handleMTNMoMoCallback(data: MTNCallback): Promise<void> {
    try {
        const referenceId = data.referenceId || data.externalId;
        const status = data.status;
        
        if (!referenceId) {
            console.warn('[Payment Webhook] MTN callback missing reference ID');
            return;
        }

        // Find pending payment by reference
        const { data: pendingPayment } = await supabase
            .from('payments')
            .select('*')
            .eq('payment_reference', referenceId)
            .eq('status', 'pending')
            .single();

        if (!pendingPayment) {
            console.warn('[Payment Webhook] No pending payment found for MTN ref:', referenceId);
            return;
        }

        if (status === 'SUCCESSFUL') {
            // Update payment as completed
            await supabase
                .from('payments')
                .update({
                    status: 'completed',
                    metadata: {
                        ...pendingPayment.metadata,
                        financialTransactionId: data.financialTransactionId,
                        transactionDate: new Date().toISOString(),
                    },
                })
                .eq('id', pendingPayment.id);

            // Allocate to invoice if applicable
            if (pendingPayment.invoice_id) {
                await supabase
                    .from('payment_allocations')
                    .insert({
                        payment_id: pendingPayment.id,
                        invoice_id: pendingPayment.invoice_id,
                        amount: pendingPayment.amount,
                    });

                // Update invoice amount_paid
                const { data: invoice } = await supabase
                    .from('invoices')
                    .select('amount_paid, total_amount')
                    .eq('id', pendingPayment.invoice_id)
                    .single();

                if (invoice) {
                    const newAmountPaid = invoice.amount_paid + pendingPayment.amount;
                    const newStatus = newAmountPaid >= invoice.total_amount ? 'paid' : 'partially_paid';

                    await supabase
                        .from('invoices')
                        .update({
                            amount_paid: newAmountPaid,
                            status: newStatus,
                        })
                        .eq('id', pendingPayment.invoice_id);
                }
            }

            // Create notification
            await supabase.from('notifications').insert({
                user_id: pendingPayment.student_id,
                title: 'Payment Received',
                message: `MTN Mobile Money payment of ${pendingPayment.amount} received successfully.`,
                type: 'payment',
            });
        } else {
            // Mark payment as failed
            await supabase
                .from('payments')
                .update({
                    status: 'failed',
                    metadata: {
                        ...pendingPayment.metadata,
                        error: data.reason || 'Payment failed',
                    },
                })
                .eq('id', pendingPayment.id);

            console.error('[Payment Webhook] MTN payment failed:', data.reason);
        }
    } catch (error) {
        console.error('[Payment Webhook] Error processing MTN callback:', error);
        throw error;
    }
}

/**
 * Verify payment manually (for admin use)
 */
export async function verifyPaymentManually(
    paymentId: string,
    receiptNumber: string,
    userId: string
): Promise<void> {
    const { data: payment } = await supabase
        .from('payments')
        .select('*')
        .eq('id', paymentId)
        .single();

    if (!payment) {
        throw new Error('Payment not found');
    }

    // Update payment
    await supabase
        .from('payments')
        .update({
            status: 'completed',
            processed_by: userId,
            metadata: {
                ...payment.metadata,
                manualVerification: true,
                receiptNumber,
                verifiedAt: new Date().toISOString(),
            },
        })
        .eq('id', paymentId);

    // Allocate to invoice if applicable
    if (payment.invoice_id) {
        await supabase
            .from('payment_allocations')
            .insert({
                payment_id: payment.id,
                invoice_id: payment.invoice_id,
                amount: payment.amount,
            });

        // Update invoice
        const { data: invoice } = await supabase
            .from('invoices')
            .select('amount_paid, total_amount')
            .eq('id', payment.invoice_id)
            .single();

        if (invoice) {
            const newAmountPaid = invoice.amount_paid + payment.amount;
            const newStatus = newAmountPaid >= invoice.total_amount ? 'paid' : 'partially_paid';

            await supabase
                .from('invoices')
                .update({
                    amount_paid: newAmountPaid,
                    status: newStatus,
                })
                .eq('id', payment.invoice_id);
        }
    }

    // Payment manually verified successfully
}
