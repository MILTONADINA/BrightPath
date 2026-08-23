import {
    PaymentGateway,
    PaymentRequest,
    PaymentResponse,
    PaymentStatusResponse,
} from '../payment-gateway';
import { backendApi } from '@/lib/api/backendApi';
import { toExactMoneyString } from '@/lib/exact-money';

/**
 * MTN MoMo Gateway Implementation
 *
 * Initiation is delegated to the backend (`/payments/mtn/initiate`), which
 * holds the MTN MoMo credentials server-side. The browser never sees MTN
 * secrets and never calls the MTN Collections API directly.
 */
export class MtnMomoGateway implements PaymentGateway {
    async initiatePayment(request: PaymentRequest): Promise<PaymentResponse> {
        if (!request.phoneNumber) {
            throw new Error('Phone number required for MTN MoMo');
        }

        try {
            const idempotencyKey = `${Date.now()}-${crypto.randomUUID()}`;

            const { data } = await backendApi.post<{
                id?: string;
                referenceId?: string;
                error?: string;
            }>(
                '/finance/payments/mtn/initiate',
                {
                    invoiceId: request.metadata?.invoiceId as string | undefined,
                    reference: request.reference,
                    phoneNumber: request.phoneNumber,
                    // INV-MONEY-002: MobileMoneyInitiateDto.amount is @IsExactMoney.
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
                transactionId: data?.id || data?.referenceId || '',
                status: 'pending',
                providerReference: data?.referenceId,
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
        // Query payment status via backend API. The backend reconciles with the
        // MTN MoMo API server-side when the payment is still pending.
        const { data: payment } = await backendApi.get<{
            id: string;
            status: string;
            amount: number;
            payment_reference: string | null;
            [key: string]: unknown;
        }>(`/finance/payments/${transactionId}`);

        if (!payment) throw new Error('Payment not found');

        return {
            transactionId,
            status: payment.status as PaymentStatusResponse['status'],
            amount: payment.amount,
            currency: 'NGN',
            providerReference: payment.payment_reference || undefined,
        };
    }
}
