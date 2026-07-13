import {
    PaymentGateway,
    PaymentRequest,
    PaymentResponse,
    PaymentStatusResponse,
} from '../payment-gateway';
import { backendApi } from '@/lib/api/backendApi';

/**
 * M-Pesa Gateway Implementation
 *
 * Initiation is delegated to the backend (`/payments/mpesa/initiate`), which
 * holds the Daraja credentials server-side. The browser never sees M-Pesa
 * secrets and never calls Safaricom directly.
 */
export class MpesaGateway implements PaymentGateway {
    async initiatePayment(request: PaymentRequest): Promise<PaymentResponse> {
        if (!request.phoneNumber) {
            throw new Error('Phone number is required for M-Pesa payments');
        }

        try {
            const idempotencyKey = `${Date.now()}-${crypto.randomUUID()}`;

            const { data } = await backendApi.post<{
                id?: string;
                CheckoutRequestID?: string;
                CustomerMessage?: string;
                error?: string;
            }>(
                '/finance/mpesa/initiate',
                {
                    invoice_id: request.metadata?.invoiceId as string | undefined,
                    reference: request.reference,
                    phone_number: request.phoneNumber,
                    amount: request.amount,
                    student_id: request.metadata?.studentId as string | undefined,
                },
                { headers: { 'idempotency-key': idempotencyKey } },
            );

            if (data?.error) {
                throw new Error(data.error);
            }

            return {
                success: true,
                transactionId: data?.id || data?.CheckoutRequestID || '',
                status: 'pending',
                providerReference: data?.CheckoutRequestID,
                requiresAction: true, // User needs to enter PIN
                message: data?.CustomerMessage,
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

    async checkStatus(transactionId: string): Promise<PaymentStatusResponse> {
        // Query payment status via backend API. The backend reconciles with the
        // M-Pesa Daraja query API server-side when the payment is still pending.
        const { data: payment } = await backendApi.get<{
            id: string;
            status: string;
            amount: number;
            payment_reference: string | null;
            updated_at: string;
        }>(`/finance/payments/${transactionId}`);

        if (!payment) {
            throw new Error('Payment not found');
        }

        return {
            transactionId,
            status: payment.status as PaymentStatusResponse['status'],
            amount: payment.amount,
            currency: 'KES',
            providerReference: payment.payment_reference || undefined,
            paidAt: payment.status === 'completed' ? new Date(payment.updated_at) : undefined,
        };
    }
}
