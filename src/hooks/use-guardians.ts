import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from 'sonner';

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
            const params = organizationId ? `?organizationId=${organizationId}` : '';
            const response = await api.get<Guardian[]>(`/guardians${params}`);
            return response.data;
        },
    });
}

export function useGuardian(id: string) {
    return useQuery({
        queryKey: ['guardians', id],
        queryFn: async () => {
            const response = await api.get<Guardian>(`/guardians/${id}`);
            return response.data;
        },
        enabled: !!id,
    });
}

export function useGuardiansByStudent(studentId: string) {
    return useQuery({
        queryKey: ['guardians', 'student', studentId],
        queryFn: async () => {
            const response = await api.get<Guardian[]>(`/guardians/student/${studentId}`);
            return response.data;
        },
        enabled: !!studentId,
    });
}

export function useCreateGuardian() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: CreateGuardianInput) => {
            const response = await api.post<Guardian>('/guardians', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['guardians'] });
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

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<CreateGuardianInput> }) => {
            const response = await api.patch<Guardian>(`/guardians/${id}`, data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['guardians'] });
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

    return useMutation({
        mutationFn: async (id: string) => {
            await api.delete(`/guardians/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['guardians'] });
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

    return useMutation({
        mutationFn: async (data: LinkGuardianInput) => {
            const response = await api.post<StudentGuardian>('/guardians/link', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['guardians'] });
            queryClient.invalidateQueries({ queryKey: ['students'] });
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

    return useMutation({
        mutationFn: async ({ studentId, guardianId }: { studentId: string; guardianId: string }) => {
            await api.delete(`/guardians/link/${studentId}/${guardianId}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['guardians'] });
            queryClient.invalidateQueries({ queryKey: ['students'] });
            toast.success('Guardian unlinked from student');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to unlink guardian');
        },
    });
}
