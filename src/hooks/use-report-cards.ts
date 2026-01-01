import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from 'sonner';

interface ApiError {
    response?: { data?: { message?: string } };
}

export interface GenerateReportCardInput {
    studentId: string;
    termId: string;
}

export interface GenerateBulkReportCardsInput {
    classId: string;
    termId: string;
}

export function useGenerateReportCard() {
    return useMutation({
        mutationFn: async ({ studentId, termId }: GenerateReportCardInput) => {
            const response = await api.get(`/report-cards/student/${studentId}?termId=${termId}`, {
                responseType: 'blob',
            });
            return response.data;
        },
        onSuccess: (blob, variables) => {
            // Download PDF
            const url = window.URL.createObjectURL(new Blob([blob]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `report-card-${variables.studentId}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            toast.success('Report card generated successfully');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to generate report card');
        },
    });
}

export function useGenerateBulkReportCards() {
    return useMutation({
        mutationFn: async ({ classId, termId }: GenerateBulkReportCardsInput) => {
            const response = await api.get(`/report-cards/class/${classId}/bulk?termId=${termId}`);
            return response.data;
        },
        onSuccess: (data) => {
            toast.success(`Generated ${data.generated} report cards`);
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to generate report cards');
        },
    });
}
