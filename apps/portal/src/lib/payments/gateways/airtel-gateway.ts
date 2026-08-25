import {
    PaymentGateway,
    PaymentRequest,
    PaymentResponse,
    PaymentStatusResponse,
} from '../payment-gateway';
import { backendApi } from '@/lib/api/backendApi';
import { toExactMoneyString } from '@/lib/exact-money';

/**
 * Airtel Money Gateway Implementation
 *
 * Initiation is delegated to the backend (`/payments/airtel/initiate`), which
 * holds the Airtel Money credentials server-side. The browser never sees
 * Airtel secrets and never calls the Airtel API directly.
 */
export class AirtelMoneyGateway implements PaymentGateway {
    async initiatePayment(request: PaymentRequest): Promise<PaymentResponse> {
        if (!request.phoneNumber) {
            throw new Error('Phone number required for Airtel Money');
        }

        try {
            const idempotencyKey = `${Date.now()}-${crypto.randomUUID()}`;

            const { data } = await backendApi.post<{
                id?: string;
                transactionId?: string;
                error?: string;
            }>(
                '/payments/airtel/initiate',
                {
                    invoiceId: request.metadata?.invoiceId as string | undefined,
                    reference: request.reference,
                    phoneNumber: request.phoneNumber,
                    // INV-MONEY-002: AirtelInitiateDto.amount is @IsExactMoney.
                    amount: toExactMoneyString(request.amount),
                    currency: request.currency,
                    student_id: request.metadata?.studentId as string | undefined,
                },
                { headers: { 'idempotency-key': idempotencyKey } },
            );

            if (data?.error) {
                throw new Error(data.error);
            }

            return {
                success: true,
                transactionId: data?.id || data?.transactionId || '',
                status: 'pending',
                providerReference: data?.transactionId,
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
        const { data: payment } = await backendApi.get<{
            id: string;
            status: string;
            amount: string;
            payment_reference: string | null;
            [key: string]: unknown;
        }>(`/finance/payments/${transactionId}`);

        if (!payment) throw new Error('Payment not found');

        return {
            transactionId,
            status: payment.status as PaymentStatusResponse['status'],
            amount: payment.amount,
            currency: 'UGX',
            providerReference: payment.payment_reference || undefined,
        };
    }
}
