import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

interface ApiError {
    message?: string;
    response?: { data?: { message?: string } };
}

export interface Announcement {
    id: string;
    title: string;
    message: string;
    type?: 'info' | 'warning' | 'error' | 'success';
    priority?: 'low' | 'medium' | 'high';
    target_audience?: string;
    start_date?: string;
    end_date?: string;
    is_published?: boolean;
    is_active?: boolean;
    created_at: string;
    updated_at: string;
    author_id?: string;
    users?: {
        first_name: string | null;
        last_name: string | null;
    };
}

export interface CreateAnnouncementInput {
    title: string;
    message: string;
    type?: string;
    priority?: string;
    target_audience?: string;
    start_date?: string;
    end_date?: string;
    is_published?: boolean;
}

export type UpdateAnnouncementInput = Partial<CreateAnnouncementInput>;

const TARGET_AUDIENCES = ['all', 'students', 'parents', 'teachers', 'staff', 'class'] as const;
const DTO_PRIORITIES = ['low', 'normal', 'high'] as const;

// Map the portal's UI-shaped input to the backend CommCreateAnnouncementDto.
// The DTO (whitelist + forbidNonWhitelisted) accepts ONLY
// { title, content, target_audience, class_id, priority, expires_at }.
// The portal page carries {message, type, is_published, priority:'medium'} which
// 400s otherwise: content is required, priority must be low|normal|high, and
// message/type/is_published have no backing column.
export function mapCreateAnnouncementToDto(input: CreateAnnouncementInput) {
    const priority = input.priority === 'medium'
        ? 'normal'
        : (DTO_PRIORITIES as readonly string[]).includes(input.priority ?? '')
            ? input.priority
            : 'normal';
    const target_audience = (TARGET_AUDIENCES as readonly string[]).includes(input.target_audience ?? '')
        ? input.target_audience
        : 'all';
    return {
        title: input.title,
        content: input.message,
        target_audience,
        priority,
    };
}

// Map the portal's UI-shaped update input to the backend CommUpdateAnnouncementDto.
// The update DTO (whitelist + forbidNonWhitelisted) accepts ONLY
// { title, content, target_audience, is_published }. The portal page carries
// {message, type, priority, start_date, end_date} which 400s otherwise — and the
// body text lives in `message` while the column is `content`, so without this map
// the edited body silently never saves. Only emit keys that are actually present
// so a partial edit stays partial.
export function mapUpdateAnnouncementToDto(input: UpdateAnnouncementInput) {
    const dto: {
        title?: string;
        content?: string;
        target_audience?: string;
        is_published?: boolean;
    } = {};
    if (input.title !== undefined) dto.title = input.title;
    if (input.message !== undefined) dto.content = input.message;
    if (input.target_audience !== undefined) {
        dto.target_audience = (TARGET_AUDIENCES as readonly string[]).includes(input.target_audience)
            ? input.target_audience
            : 'all';
    }
    if (input.is_published !== undefined) dto.is_published = input.is_published;
    return dto;
}

export function useAnnouncements(targetAudience?: string) {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    const query = useQuery({
        queryKey: ['announcements', targetAudience],
        queryFn: async () => {
            const params = targetAudience ? `?target_audience=${targetAudience}` : '';
            const response = await backendApi.get<Announcement[]>(`/communication/announcements${params}`);
            // GET /communication/announcements paginates → backendApi unwraps only
            // the outer {success,data}, leaving response.data as the inner
            // { data: Announcement[], meta }. Return the array, not the envelope.
            const body = response.data as unknown;
            return Array.isArray(body) ? body : ((body as { data?: Announcement[] })?.data ?? []);
        },
    });

    const createMutation = useMutation({
        mutationFn: async (data: CreateAnnouncementInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "announcements");

            const response = await backendApi.post<Announcement>(
                '/communication/announcements',
                mapCreateAnnouncementToDto(data),
            );

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "announcement.created",
                entityType: "announcement",
                entityId: response.data.id,
                details: { title: data.title, targetAudience: data.target_audience },
            });

            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['announcements'] });
            toast.success('Announcement created successfully');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(`Failed to create announcement: ${err.response?.data?.message || err.message}`);
        },
    });

    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateAnnouncementInput }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "announcements", id);

            const response = await backendApi.patch<Announcement>(
                `/communication/announcements/${id}`,
                mapUpdateAnnouncementToDto(data),
            );

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "announcement.updated",
                entityType: "announcement",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['announcements'] });
            toast.success('Announcement updated successfully');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(`Failed to update announcement: ${err.response?.data?.message || err.message}`);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "announcements", id);

            await backendApi.delete(`/communication/announcements/${id}`);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "announcement.deleted",
                entityType: "announcement",
                entityId: id,
                details: { deleted: true },
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['announcements'] });
            toast.success('Announcement deleted successfully');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(`Failed to delete announcement: ${err.response?.data?.message || err.message}`);
        },
    });

    return {
        announcements: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        error: query.error,
        createAnnouncement: createMutation.mutate,
        updateAnnouncement: updateMutation.mutate,
        deleteAnnouncement: deleteMutation.mutate,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}

// Broadcast page recipient counts
import { fetchBroadcastRecipientCounts } from '@/lib/api/communication';

export function useBroadcastRecipientCounts(tenantId: string | undefined) {
    return useQuery({
        queryKey: ['recipient-counts', tenantId],
        queryFn: () => fetchBroadcastRecipientCounts(tenantId!),
        enabled: !!tenantId,
        staleTime: 5 * 60 * 1000,
    });
}

