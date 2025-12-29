import {
    PaymentGateway,
    PaymentRequest,
    PaymentResponse,
    PaymentStatusResponse,
} from '../payment-gateway';
import { mtnMomoClient } from '../processors/mtn-momo';
import { supabase } from '@/integrations/supabase/client';

export class MtnMomoGateway implements PaymentGateway {
    async initiatePayment(request: PaymentRequest): Promise<PaymentResponse> {
        if (!request.phoneNumber) {
            throw new Error('Phone number required for MTN MoMo');
        }

        try {
            const response = await mtnMomoClient.requestToPay({
                amount: request.amount.toString(),
                currency: request.currency,
                externalId: request.reference,
                payer: {
                    partyIdType: 'MSISDN',
                    partyId: request.phoneNumber,
                },
                payerMessage: request.description,
                payeeNote: `Payment for ${request.reference}`,
            });

            const { data: payment, error } = await supabase
                .from('payments')
                .insert({
                    student_id: request.metadata?.studentId,
                    invoice_id: request.metadata?.invoiceId,
                    amount: request.amount,
                    payment_method: 'mtn_momo',
                    payment_reference: response.referenceId,
                    phone_number: request.phoneNumber,
                    payment_date: new Date().toISOString(),
                    status: 'pending',
                })
                .select()
                .single();

            if (error) throw error;

            return {
                success: true,
                transactionId: payment.id,
                status: 'pending',
                providerReference: response.referenceId,
                requiresAction: true,
                message: 'Please approve on your phone',
            };
        } catch (error) {
            return {
                success: false,
                transactionId: '',
                status: 'failed',
                message: error instanceof Error ? error.message : 'Failed',
            };
        }
    }

    async checkStatus(transactionId: string): Promise<PaymentStatusResponse> {
        const { data: payment } = await supabase
            .from('payments')
            .select('*')
            .eq('id', transactionId)
            .single();

        if (!payment) throw new Error('Payment not found');

        // Query MTN MoMo API for latest status
        if (payment.status === 'pending' && payment.payment_reference) {
            try {
                const mtnStatus = await mtnMomoClient.getPaymentStatus(payment.payment_reference);
                const status = mtnMomoClient.parseStatus(mtnStatus.status);

                if (status !== 'pending') {
                    await supabase
                        .from('payments')
                        .update({ status })
                        .eq('id', transactionId);
                }

                return {
                    transactionId,
                    status,
                    amount: parseFloat(mtnStatus.amount),
                    currency: mtnStatus.currency,
                    providerReference: mtnStatus.financialTransactionId,
                };
            } catch (error) {
                // Return database status if API query fails
            }
        }

        return {
            transactionId,
            status: payment.status as 'pending' | 'completed' | 'failed' | 'cancelled',
            amount: payment.amount,
            currency: 'NGN',
            providerReference: payment.payment_reference,
        };
    }
}
