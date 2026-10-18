import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backend-api-client';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { fetchAllRows } from '@/lib/api/pagination';

interface ApiError {
    response?: { data?: { message?: string } };
}

export interface Guardian {
    id: string;
    tenant_id: string;
    organization_id?: string;
    user_id?: string;
    title?: 'Mr' | 'Mrs' | 'Ms' | 'Dr' | 'Prof' | 'Rev';
    first_name: string;
    last_name: string;
    phone_primary: string;
    phone_secondary?: string;
    email?: string;
    address?: string;
    city?: string;
    postal_code?: string;
    occupation?: string;
    employer?: string;
    work_phone?: string;
    national_id?: string;
    photo_url?: string;
    preferred_language: string;
    preferred_contact_method: 'sms' | 'email' | 'phone_call' | 'whatsapp' | 'in_app';
    sms_opt_in: boolean;
    email_opt_in: boolean;
    created_at: string;
    updated_at: string;
    student_guardians?: StudentGuardian[];
}

export interface StudentGuardian {
    id: string;
    tenant_id: string;
    student_id: string;
    guardian_id: string;
    relationship: 'mother' | 'father' | 'guardian' | 'grandmother' | 'grandfather' | 'aunt' | 'uncle' | 'sibling' | 'other';
    is_primary_contact: boolean;
    is_emergency_contact: boolean;
    can_pickup: boolean;
    custody_rights?: 'full' | 'partial' | 'none';
    notes?: string;
    created_at: string;
    updated_at: string;
}

export interface CreateGuardianInput {
    title?: Guardian['title'];
    first_name: string;
    last_name: string;
    phone_primary: string;
    phone_secondary?: string;
    email?: string;
    address?: string;
    city?: string;
    postal_code?: string;
    occupation?: string;
    employer?: string;
    work_phone?: string;
    national_id?: string;
    preferred_language?: string;
    preferred_contact_method?: Guardian['preferred_contact_method'];
    sms_opt_in?: boolean;
    email_opt_in?: boolean;
}

export interface LinkGuardianInput {
    student_id: string;
    guardian_id: string;
    relationship: StudentGuardian['relationship'];
    is_primary_contact?: boolean;
    is_emergency_contact?: boolean;
    can_pickup?: boolean;
    custody_rights?: StudentGuardian['custody_rights'];
    notes?: string;
}

export function useGuardians(organizationId?: string) {
    return useQuery({
        queryKey: ['guardians', organizationId],
        queryFn: async () => {
            return fetchAllRows<Guardian>((after) => backendApi.get('/guardians', {
                params: { organizationId, limit: 100, after },
            }), { resource: 'Guardian register' });
        },
    });
}

export function useGuardian(id: string) {
    return useQuery({
        queryKey: ['guardians', id],
        queryFn: async () => {
            const { data } = await backendApi.get<Guardian>(`/guardians/${id}`);
            return (((data as unknown) as { data?: Guardian })?.data ?? data) as Guardian;
        },
        enabled: !!id,
    });
}

export function useGuardiansByStudent(studentId: string) {
    return useQuery({
        queryKey: ['guardians', 'student', studentId],
        queryFn: async () => {
            const { data } = await backendApi.get<Guardian[]>(`/guardians/student/${studentId}`);
            return Array.isArray(data) ? data : (((data as unknown) as { data?: Guardian[] })?.data ?? []);
        },
        enabled: !!studentId,
    });
}

export function useCreateGuardian() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (data: CreateGuardianInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "guardians");

            const { data: res } = await backendApi.post<Guardian>('/guardians', data);
            const guardian = (((res as unknown) as { data?: Guardian })?.data ?? res) as Guardian;

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "guardian.created",
                entityType: "guardian",
                entityId: guardian.id,
                details: { firstName: data.first_name, lastName: data.last_name },
            });

            return guardian;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['guardians'] });
            toast.success('Guardian created successfully');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to create guardian');
        },
    });
}

export function useUpdateGuardian() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<CreateGuardianInput> }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "guardians", id);

            const { data: res } = await backendApi.patch<Guardian>(`/guardians/${id}`, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "guardian.updated",
                entityType: "guardian",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return (((res as unknown) as { data?: Guardian })?.data ?? res) as Guardian;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['guardians'] });
            toast.success('Guardian updated successfully');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to update guardian');
        },
    });
}

export function useDeleteGuardian() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "guardians", id);

            await backendApi.delete(`/guardians/${id}`);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "guardian.deleted",
                entityType: "guardian",
                entityId: id,
                details: { deleted: true },
            });
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['guardians'] });
            toast.success('Guardian deleted successfully');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to delete guardian');
        },
    });
}

export function useLinkGuardianToStudent() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (data: LinkGuardianInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "student_guardians");

            const { data: res } = await backendApi.post<StudentGuardian>('/guardians/link', data);
            const link = (((res as unknown) as { data?: StudentGuardian })?.data ?? res) as StudentGuardian;

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "guardian.linked",
                entityType: "student_guardian",
                entityId: link.id,
                details: { studentId: data.student_id, guardianId: data.guardian_id, relationship: data.relationship },
            });

            return link;
        },
        onSuccess: async () => {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ['guardians'] }),
              queryClient.invalidateQueries({ queryKey: ['students'] }),
            ]);
            toast.success('Guardian linked to student successfully');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to link guardian');
        },
    });
}

export function useUnlinkGuardianFromStudent() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ studentId, guardianId }: { studentId: string; guardianId: string }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "student_guardians");

            await backendApi.delete(`/guardians/link/${studentId}/${guardianId}`);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "guardian.unlinked",
                entityType: "student_guardian",
                details: { studentId, guardianId },
            });
        },
        onSuccess: async () => {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ['guardians'] }),
              queryClient.invalidateQueries({ queryKey: ['students'] }),
            ]);
            toast.success('Guardian unlinked from student');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to unlink guardian');
        },
    });
}
