import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backend-api-client';
import { toast } from 'sonner';
import { AxiosError } from 'axios';

interface ApiErrorResponse {
    message: string;
}

export interface SmsRecipient {
    phone: string;
    name?: string;
}

export interface SendSmsInput {
    recipients: SmsRecipient[];
    message: string;
    senderId?: string;
}

export interface SendBulkSmsInput {
    recipientType: 'all_parents' | 'class' | 'grade_level' | 'custom';
    message: string;
    filterIds?: string[];
}

export function useSendSms() {
    return useMutation({
        mutationFn: async (data: SendSmsInput) => {
            const response = await backendApi.post('/sms/send', data);
            return response.data;
        },
        onSuccess: (data) => {
            const sent = data.filter((r: { success: boolean }) => r.success).length;
            const failed = data.filter((r: { success: boolean }) => !r.success).length;
            toast.success(`SMS sent to ${sent} recipients. ${failed > 0 ? `${failed} failed.` : ''}`);
        },
        onError: (error: AxiosError<ApiErrorResponse>) => {
            toast.error(error.response?.data?.message || 'Failed to send SMS');
        },
    });
}

export function useSendBulkSms() {
    return useMutation({
        mutationFn: async (data: SendBulkSmsInput) => {
            const response = await backendApi.post('/sms/send-bulk', data);
            return response.data;
        },
        onSuccess: (data) => {
            toast.success(`Bulk SMS sent: ${data.sent} successful, ${data.failed} failed`);
        },
        onError: (error: AxiosError<ApiErrorResponse>) => {
            toast.error(error.response?.data?.message || 'Failed to send bulk SMS');
        },
    });
}
