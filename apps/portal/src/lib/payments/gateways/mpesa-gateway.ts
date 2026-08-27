import {
    PaymentGateway,
    PaymentRequest,
    PaymentResponse,
    PaymentStatusResponse,
} from '../payment-gateway';
import { backendApi } from '@/lib/api/backendApi';
import { exactMoneyMinorUnits } from '@/lib/exact-money';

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
            const amountMinor = exactMoneyMinorUnits(request.amount);
            const wholeShillings = amountMinor === null ? null : amountMinor / 100n;
            if (
                amountMinor === null || amountMinor <= 0n || amountMinor % 100n !== 0n ||
                wholeShillings === null || wholeShillings > BigInt(Number.MAX_SAFE_INTEGER)
            ) throw new Error('M-Pesa amount must be a safe whole-shilling value');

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
                    amount: Number(wholeShillings), // justified: positive integer was bounded to MAX_SAFE_INTEGER above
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
            amount: string;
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
