import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as healthApi from "@/lib/api/health";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from 'sonner';
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { MedicalRecord } from "@/lib/api/health";

export type CreateMedicalRecordInput = Record<string, unknown>;

export function useMedicalRecords(page = 1, search?: string) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['medical-records', profile?.tenant_id, page, search],
        queryFn: async () => {
            if (!profile?.tenant_id) throw new Error("No tenant context");
            return healthApi.fetchMedicalRecords(profile.tenant_id, page, 50, search);
        },
        enabled: !!profile?.tenant_id
    });
}

export function useMedicalRecordStatistics() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['medical-record-statistics', profile?.tenant_id],
        queryFn: () => healthApi.fetchMedicalRecordStatistics(),
        enabled: !!profile?.tenant_id,
    });
}

export function useMedicalRecordByStudent(studentId: string) {
    return useQuery({
        queryKey: ['medical-records', 'student', studentId],
        queryFn: async () => {
            return healthApi.fetchMedicalRecordByStudent(studentId);
        },
        enabled: !!studentId,
    });
}

export function useCreateMedicalRecord() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: CreateMedicalRecordInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "medical_records");

            const result = await healthApi.createMedicalRecord(input, profile.tenant_id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "medical_record.created",
                entityType: "medical_record",
                entityId: (result as { id?: string })?.id,
                details: { studentId: input.student_id },
            });

            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['medical-records'] });
            toast.success('Medical record created successfully');
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Failed to create medical record');
        },
    });
}

export function useUpdateMedicalRecord() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ studentId, data }: { studentId: string; data: Record<string, unknown> }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "medical_records", studentId);

            const result = await healthApi.updateMedicalRecord(studentId, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "medical_record.updated",
                entityType: "medical_record",
                entityId: studentId,
                details: { updates: Object.keys(data) },
            });

            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['medical-records'] });
            toast.success('Medical record updated successfully');
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Failed to update medical record');
        },
    });
}

export function useDeleteMedicalRecord() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (studentId: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "medical_records", studentId);

            const result = await healthApi.deleteMedicalRecord(studentId);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "medical_record.deleted",
                entityType: "medical_record",
                entityId: studentId,
                details: { deleted: true },
            });

            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['medical-records'] });
            toast.success('Medical record deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Failed to delete medical record');
        },
    });
}
