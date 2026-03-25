import {
    PaymentGateway,
    PaymentRequest,
    PaymentResponse,
    PaymentStatusResponse,
} from '../payment-gateway';
import { mtnMomoClient } from '../processors/mtn-momo';
import { backendApi } from '@/lib/api/backendApi';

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

            const { data: payment } = await backendApi.post<{
                id: string;
                [key: string]: unknown;
            }>('/payments', {
                student_id: request.metadata?.studentId,
                invoice_id: request.metadata?.invoiceId,
                amount: request.amount,
                payment_method: 'mtn_momo',
                payment_reference: response.referenceId,
                phone_number: request.phoneNumber,
                payment_date: new Date().toISOString(),
                status: 'pending',
            });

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
        const { data: payment } = await backendApi.get<{
            id: string;
            status: string;
            amount: number;
            payment_reference: string | null;
            [key: string]: unknown;
        }>(`/payments/${transactionId}`);

        if (!payment) throw new Error('Payment not found');

        // Query MTN MoMo API for latest status
        if (payment.status === 'pending' && payment.payment_reference) {
            try {
                const mtnStatus = await mtnMomoClient.getPaymentStatus(payment.payment_reference);
                const status = mtnMomoClient.parseStatus(mtnStatus.status);

                if (status !== 'pending') {
                    await backendApi.patch(`/payments/${transactionId}`, { status });
                }

                return {
                    transactionId,
                    status,
                    amount: parseFloat(mtnStatus.amount),
                    currency: mtnStatus.currency,
                    providerReference: mtnStatus.financialTransactionId,
                };
            } catch (_error) {
                // Return database status if API query fails
            }
        }

        return {
            transactionId,
            status: payment.status as PaymentStatusResponse['status'],
            amount: payment.amount,
            currency: 'NGN',
            providerReference: payment.payment_reference || undefined,
        };
    }
}
