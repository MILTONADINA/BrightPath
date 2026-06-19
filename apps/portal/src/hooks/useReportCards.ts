import { useMutation } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backend-api-client';
import { toast } from 'sonner';
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { trackEvent } from "@/lib/posthog";

interface ApiError { response?: { data?: { message?: string } }; }

export interface GenerateReportCardInput { studentId: string; termId: string; }
export interface GenerateBulkReportCardsInput { classId: string; termId: string; }

export function useGenerateReportCard() {
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ studentId, termId }: GenerateReportCardInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "report_cards");

            // Blob download: pass the axios config through and read response.data
            // (a Blob) directly. The backendApi response interceptor only unwraps
            // plain {success,data} objects, so a Blob passes through untouched.
            const response = await backendApi.get(`/report-cards/student/${studentId}?termId=${termId}`, { responseType: 'blob' });

            await logAuditEvent({
                userId: profile.id, tenantId: profile.tenant_id,
                action: "report_card.generated", entityType: "report_card",
                details: { studentId, termId },
            });

            return response.data as Blob;
        },
        onSuccess: (blob, variables) => {
            const url = window.URL.createObjectURL(new Blob([blob]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `report-card-${variables.studentId}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            toast.success('Report card generated successfully');
            // SG-8 product funnel: a report card was generated.
            trackEvent('report_generated', { report_type: 'report_card', format: 'pdf' });
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to generate report card');
        },
    });
}

export function useGenerateBulkReportCards() {
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ classId, termId }: GenerateBulkReportCardsInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "report_cards");

            const { data } = await backendApi.get<{ generated: number }>(`/report-cards/class/${classId}/bulk?termId=${termId}`);

            await logAuditEvent({
                userId: profile.id, tenantId: profile.tenant_id,
                action: "report_cards.bulk_generated", entityType: "report_card",
                details: { classId, termId },
            });

            const result = (((data as unknown) as { data?: { generated: number } })?.data ?? data) as { generated: number };
            return result;
        },
        onSuccess: (data) => {
            toast.success(`Generated ${data.generated} report cards`);
            // SG-8 product funnel: report cards were generated in bulk.
            trackEvent('report_generated', { report_type: 'report_card_bulk', format: 'pdf' });
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to generate report cards');
        },
    });
}
