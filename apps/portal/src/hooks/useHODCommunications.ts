/**
 * HOD Communications Hooks
 * 
 * React Query hooks for HOD department communications
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
    fetchHODDepartment,
    fetchDepartmentStaffCount,
    fetchHODAnnouncements,
    createHODAnnouncement,
    fetchDepartmentPendingGrades,
    verifyGrades,
} from '@/lib/api/hod';
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

// ============================================================================
// COMMUNICATIONS HOOKS
// ============================================================================

export function useHODDepartmentInfo() {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['hod-department', profile?.id],
        queryFn: () => {
            if (!profile?.id) return null;
            return fetchHODDepartment(profile.id);
        },
        enabled: !!profile?.id,
        staleTime: 60 * 60 * 1000,
    });
}

export function useDepartmentStaffCount(departmentId?: string) {
    return useQuery({
        queryKey: ['department-staff-count', departmentId],
        queryFn: () => {
            if (!departmentId) return 0;
            return fetchDepartmentStaffCount(departmentId);
        },
        enabled: !!departmentId,
        staleTime: 5 * 60 * 1000,
    });
}

export function useHODAnnouncements() {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['department-announcements', profile?.id, profile?.tenant_id],
        queryFn: () => {
            if (!profile?.id || !profile?.tenant_id) return [];
            return fetchHODAnnouncements(profile.id, profile.tenant_id);
        },
        enabled: !!profile?.id && !!profile?.tenant_id,
        staleTime: 5 * 60 * 1000,
    });
}

export function useCreateHODAnnouncement() {
    const { profile } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: { title: string; content: string; target: string }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
            
            await requirePermission(profile.id, "create", "announcement");

            const result = await createHODAnnouncement({
                tenantId: profile.tenant_id,
                authorId: profile.id,
                title: data.title,
                content: data.content,
                targetAudience: data.target,
            });

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "announcement.created",
                entityType: "announcement",
                entityId: result?.id, // Assuming createHODAnnouncement returns object with ID
                details: { title: data.title, target: data.target },
            });
            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['department-announcements'] });
            toast.success('Announcement sent successfully');
        },
        onError: (err: Error) => {
            toast.error(`Failed to send: ${err.message}`);
        },
    });
}

// ============================================================================
// GRADES HOOKS
// ============================================================================

export function useDepartmentPendingGrades(departmentName?: string) {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['department-pending-grades', departmentName, profile?.tenant_id],
        queryFn: () => {
            if (!departmentName || !profile?.tenant_id) return [];
            return fetchDepartmentPendingGrades(departmentName, profile.tenant_id);
        },
        enabled: !!departmentName && !!profile?.tenant_id,
        staleTime: 2 * 60 * 1000,
    });
}

export function useVerifyGrades() {
    const { profile } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (gradeIds: string[]) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('User profile not found');
            
            await requirePermission(profile.id, "verify", "grade");

            const count = await verifyGrades(gradeIds, profile.id, profile.tenant_id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "grades.verified",
                entityType: "grade",
                entityId: "bulk",
                details: { count, gradeIds },
            });

            return count;
        },
        onSuccess: (count) => {
            queryClient.invalidateQueries({ queryKey: ['department-pending-grades'] });
            toast.success(`${count} grade(s) verified successfully`);
        },
        onError: (error: Error) => {
            toast.error(`Verification failed: ${error.message}`);
        },
    });
}
