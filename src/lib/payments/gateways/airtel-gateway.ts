import {
    PaymentGateway,
    PaymentRequest,
    PaymentResponse,
    PaymentStatusResponse,
} from '../payment-gateway';
import { airtelMoneyClient } from '../processors/airtel-money';
import { supabase } from '@/integrations/supabase/client';

export class AirtelMoneyGateway implements PaymentGateway {
    async initiatePayment(request: PaymentRequest): Promise<PaymentResponse> {
        if (!request.phoneNumber) {
            throw new Error('Phone number required for Airtel Money');
        }

        try {
            const transactionId = crypto.randomUUID();

            const response = await airtelMoneyClient.initiatePayment({
                phoneNumber: request.phoneNumber,
                amount: request.amount,
                reference: request.reference,
                transactionId,
            });

            const { data: payment, error } = await supabase
                .from('payments')
                .insert({
                    student_id: request.metadata?.studentId,
                    invoice_id: request.metadata?.invoiceId,
                    amount: request.amount,
                    payment_method: 'airtel_money',
                    payment_reference: response.data.transaction.id,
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
                providerReference: response.data.transaction.airtel_money_id,
                requiresAction: true,
                message: 'Please approve the payment on your phone',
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

        return {
            transactionId,
            status: payment.status as 'pending' | 'completed' | 'failed' | 'cancelled',
            amount: payment.amount,
            currency: 'UGX',
            providerReference: payment.payment_reference,
        };
    }
}
