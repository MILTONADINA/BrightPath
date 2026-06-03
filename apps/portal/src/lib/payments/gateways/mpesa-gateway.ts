import {
    PaymentGateway,
    PaymentRequest,
    PaymentResponse,
    PaymentStatusResponse,
} from '../payment-gateway';
import { mpesaClient } from '../processors/mpesa';
import { backendApi } from '@/lib/api/backendApi';

/**
 * M-Pesa Gateway Implementation
 */
export class MpesaGateway implements PaymentGateway {
    async initiatePayment(request: PaymentRequest): Promise<PaymentResponse> {
        if (!request.phoneNumber) {
            throw new Error('Phone number is required for M-Pesa payments');
        }

        try {
            // Initiate STK Push
            const response = await mpesaClient.initiateSTKPush({
                phoneNumber: request.phoneNumber,
                amount: request.amount,
                accountReference: request.reference,
                transactionDesc: request.description,
            });

            if (!request.metadata?.studentId) {
                throw new Error('Student ID is required for payment');
            }
            if (!request.metadata?.tenantId) {
                throw new Error('Tenant ID is required for payment');
            }

            // Create pending payment record via backend API
            const { data: payment } = await backendApi.post<{ id: string }>('/payments', {
                student_id: request.metadata.studentId as string,
                tenant_id: request.metadata.tenantId as string,
                receipt_number: response.CheckoutRequestID,
                invoice_id: request.metadata?.invoiceId as string | undefined,
                amount: request.amount,
                payment_method: 'mpesa',
                payment_reference: response.CheckoutRequestID,
                phone_number: request.phoneNumber,
                payment_date: new Date().toISOString(),
                status: 'pending',
            });

            return {
                success: true,
                transactionId: payment.id,
                status: 'pending',
                providerReference: response.CheckoutRequestID,
                requiresAction: true, // User needs to enter PIN
                message: response.CustomerMessage,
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
        // Query database for payment via backend API
        const { data: payment } = await backendApi.get<{
            id: string;
            status: string;
            amount: number;
            payment_reference: string | null;
            updated_at: string;
        }>(`/payments/${transactionId}`);

        if (!payment) {
            throw new Error('Payment not found');
        }

        // If still pending, query M-Pesa API
        if (payment.status === 'pending' && payment.payment_reference) {
            try {
                const mpesaStatus = await mpesaClient.querySTKPush(payment.payment_reference);
                const status = mpesaClient.parsePaymentStatus(mpesaStatus.ResultCode);

                // Update database if status changed
                if (status !== 'pending') {
                    await backendApi.patch(`/payments/${transactionId}`, { status });
                }

                return {
                    transactionId,
                    status,
                    amount: payment.amount,
                    currency: 'KES',
                    providerReference: payment.payment_reference,
                };
            } catch {
                // If M-Pesa API query fails, return current database status
                return {
                    transactionId,
                    status: payment.status as PaymentStatusResponse['status'],
                    amount: payment.amount,
                    currency: 'KES',
                    providerReference: payment.payment_reference,
                };
            }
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
