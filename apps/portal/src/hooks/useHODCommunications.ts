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
    fetchHodDepartmentId,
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
        queryFn: () => fetchHODDepartment(),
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
        queryFn: () => fetchHODAnnouncements(),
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

export function useDepartmentPendingGrades() {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['department-pending-grades', profile?.id, profile?.tenant_id],
        queryFn: async () => {
            // Resolve the HOD's department UUID from the JWT-scoped backend rather
            // than trusting a client-supplied department name. The pending-grades
            // route expects a department UUID :id, not a name.
            const departmentId = await fetchHodDepartmentId();
            if (!departmentId) return [];
            return fetchDepartmentPendingGrades(departmentId);
        },
        enabled: !!profile?.id && !!profile?.tenant_id,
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

            const count = await verifyGrades(gradeIds);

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
