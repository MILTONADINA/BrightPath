import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as healthApi from "@/lib/api/health";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from 'sonner';
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { ClinicVisit } from "@/lib/api/health";

export interface CreateClinicVisitInput {
    student_id: string;
    visit_date?: string;
    visit_time?: string;
    /** Presenting complaint / reason for the visit (canonical: `complaint`). */
    complaint: string;
    treatment?: string;
    status: 'observation' | 'discharged' | 'admitted' | 'referred';
    notes?: string;
}

export function useClinicVisits() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['clinic-visits', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) throw new Error("No tenant context");
            return healthApi.fetchClinicVisitsForTenant(profile.tenant_id);
        },
        enabled: !!profile?.tenant_id
    });
}

export function useClinicVisitStatistics(startDate?: string, endDate?: string) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['clinic-visit-statistics', profile?.tenant_id, startDate, endDate],
        queryFn: () => healthApi.getClinicStatistics(startDate, endDate),
        enabled: !!profile?.tenant_id,
    });
}

export function useCreateClinicVisit() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: CreateClinicVisitInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "clinic_visits");

            const result = await healthApi.createClinicVisitWithTenant(input, profile.tenant_id, profile.id);

            await logAuditEvent({
                userId: profile.id, tenantId: profile.tenant_id,
                action: "clinic_visit.created", entityType: "clinic_visit", entityId: result?.id,
                details: { studentId: input.student_id, status: input.status },
            });

            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['clinic-visits'] });
            toast.success('Visit logged successfully');
        },
        onError: (error: unknown) => {
            const err = error as { message?: string };
            toast.error(err.message || 'Failed to log visit');
        },
    });
}
