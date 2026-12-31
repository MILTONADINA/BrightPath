import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { postClass } from '@/lib/api/classes-create';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import type { ClassFormAccess } from '@/hooks/useClassFormAccess';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { fetchAllNumberedRows } from '@/lib/api/pagination';

export interface Class {
    id: string;
    name: string;
    grade_level_id?: string;
    academic_year_id?: string;
    class_teacher_id?: string;
    capacity?: number;
    room_number?: string;
    created_at: string;
    updated_at: string;
    grade_levels?: {
        id: string;
        name: string;
        level: number;
    };
    academic_years?: {
        id: string;
        name: string;
    };
    staff?: {
        id: string;
        user_id: string;
    };
    _count?: {
        student_enrollments: number;
    };
}

export interface CreateClassInput {
    name: string;
    // Backend CreateClassDto requires these three UUIDs (@IsNotEmpty @IsUUID):
    // organization_id, academic_year_id, grade_level_id. organization_id is NOT
    // in the JWT (a tenant can own several organizations) so it must be supplied.
    organization_id?: string;
    grade_level_id?: string;
    academic_year_id?: string;
    class_teacher_id?: string;
    capacity?: number;
    room_number?: string;
}

export type UpdateClassInput = Partial<CreateClassInput>;

interface ClassesPageMeta {
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
}

/** The stored-grant read: follow the bound cursor to the end, then order by name. */
async function fetchFormClasses(): Promise<Class[]> {
    const rows: Class[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < 50; page += 1) {
        const response: { data: { data: Class[]; meta: { hasMore: boolean; nextCursor: string | null } } } =
            await backendApi.get('/classes/form/classes', { params: { limit: 100, ...(cursor ? { cursor } : {}) } });
        const { data, meta } = response.data;
        rows.push(...data);
        if (!meta.hasMore || !meta.nextCursor) return rows.sort((a, b) => a.name.localeCompare(b.name));
        cursor = meta.nextCursor;
    }
    throw new Error('The class list is larger than this page can load safely');
}

async function fetchAllClasses(): Promise<Class[]> {
    return fetchAllNumberedRows<Class>(async (page) => {
        const response = await backendApi.get<Class[] | { data?: Class[]; meta?: ClassesPageMeta }>(
            '/classes',
            { params: { page, limit: 100 } },
        );
        const body = response.data;
        const rows = Array.isArray(body) ? body : (body?.data ?? []);
        const responseMeta = (response as typeof response & { meta?: ClassesPageMeta }).meta;
        const meta = responseMeta ?? (Array.isArray(body) ? undefined : body?.meta);
        return {
            data: rows,
            // A bare array is the interceptor's complete legacy shape. A nested
            // paginated shape must carry authoritative metadata.
            meta: meta ?? (Array.isArray(body) ? { hasMore: false } : undefined),
        };
    }, { resource: 'Class selector' });
}

export function useClasses(form?: ClassFormAccess) {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    const granted = form?.granted ?? false;
    const query = useQuery({
        queryKey: granted ? ['classes', 'form'] : ['classes'],
        enabled: form?.ready ?? true,
        // Shared selectors require the complete tenant class list. The backend
        // caps each request, so follow its explicit hasMore metadata.
        queryFn: () => (granted ? fetchFormClasses() : fetchAllClasses()),
    });

    const useClass = (id: string) => {
        return useQuery({
            queryKey: ['classes', id],
            queryFn: async () => {
                const response = await backendApi.get<Class>(`/classes/${id}`);
                return response.data;
            },
            enabled: !!id,
        });
    };

    const createMutation = useMutation({
        mutationFn: async (data: CreateClassInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            // A grant holder has no role permission to ask for; the server decides.
            if (!granted) await requirePermission(profile.id, "create", "classes");

            const response = await postClass<Class>(data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "class.created",
                entityType: "class",
                entityId: response.data.id,
                details: { name: data.name },
            });

            return response.data;
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['classes'] });
            toast.success('Class created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create class: ${error.message}`);
        },
    });

    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateClassInput }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "classes", id);

            const response = await backendApi.patch<Class>(`/classes/${id}`, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "class.updated",
                entityType: "class",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return response.data;
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['classes'] });
            toast.success('Class updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update class: ${error.message}`);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "classes", id);

            await backendApi.delete(`/classes/${id}`);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "class.deleted",
                entityType: "class",
                entityId: id,
                details: { deleted: true },
            });
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['classes'] });
            toast.success('Class deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete class: ${error.message}`);
        },
    });

    return {
        classes: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        error: query.error,
        refetch: query.refetch,
        useClass,
        createClass: createMutation.mutate,
        updateClass: updateMutation.mutate,
        deleteClass: deleteMutation.mutate,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}
