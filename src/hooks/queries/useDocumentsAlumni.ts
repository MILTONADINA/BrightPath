/**
 * React Query Hooks for Documents & Alumni
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
    uploadDocument,
    updateDocument,
    deleteDocument,
    fetchDocuments,
    fetchDocumentById,
    downloadDocument,
    getDocumentAccessLogs,
    getDocumentFolders,
    type UploadDocumentInput,
    type UpdateDocumentInput,
    type DocumentListParams,
} from '@/lib/api/documents';
import {
    createAlumni,
    updateAlumni,
    fetchAlumni,
    fetchAlumniById,
    addAlumniEmployment,
    updateAlumniEmployment,
    recordAlumniDonation,
    markThankYouSent,
    fetchAlumniDonations,
    getAlumniDonationStats,
    createAlumniEvent,
    fetchAlumniEvents,
    getAlumniStatistics,
    type CreateAlumniInput,
    type UpdateAlumniInput,
} from '@/lib/api/alumni';

type AlumniListParams = Record<string, string | boolean | undefined>;
type DonationListParams = Record<string, string | boolean | undefined>;
type EventListParams = Record<string, string | boolean | undefined>;
type CreateAlumniEventInput = Omit<Parameters<typeof createAlumniEvent>[0], never>;

// Document Query Keys
export const documentKeys = {
    all: ['documents'] as const,
    lists: () => [...documentKeys.all, 'list'] as const,
    list: (params: DocumentListParams) => [...documentKeys.lists(), params] as const,
    details: () => [...documentKeys.all, 'detail'] as const,
    detail: (id: string) => [...documentKeys.details(), id] as const,
    accessLogs: (id: string) => [...documentKeys.all, 'logs', id] as const,
    folders: (orgId?: string) => [...documentKeys.all, 'folders', orgId] as const,
};

// Alumni Query Keys
export const alumniKeys = {
    all: ['alumni'] as const,
    lists: () => [...alumniKeys.all, 'list'] as const,
    list: (params: AlumniListParams) => [...alumniKeys.lists(), params] as const,
    details: () => [...alumniKeys.all, 'detail'] as const,
    detail: (id: string) => [...alumniKeys.details(), id] as const,
    donations: (params: DonationListParams) => [...alumniKeys.all, 'donations', params] as const,
    donationStats: (year?: number) => [...alumniKeys.all, 'donation-stats', year] as const,
    events: (params: EventListParams) => [...alumniKeys.all, 'events', params] as const,
    stats: () => [...alumniKeys.all, 'stats'] as const,
};

// ============= DOCUMENT HOOKS =============

export function useDocuments(params: DocumentListParams = {}) {
    return useQuery({
        queryKey: documentKeys.list(params),
        queryFn: () => fetchDocuments(params),
    });
}

export function useDocument(id: string | undefined, enabled = true) {
    return useQuery({
        queryKey: documentKeys.detail(id!),
        queryFn: () => fetchDocumentById(id!),
        enabled: !!id && enabled,
    });
}

export function useUploadDocument() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: UploadDocumentInput) => uploadDocument(input, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: documentKeys.lists() });
            queryClient.invalidateQueries({ queryKey: documentKeys.folders() });
        },
    });
}

export function useUpdateDocument() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: UpdateDocumentInput }) =>
            updateDocument(id, data),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: documentKeys.detail(variables.id) });
            queryClient.invalidateQueries({ queryKey: documentKeys.lists() });
        },
    });
}

export function useDeleteDocument() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (id: string) => deleteDocument(id, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: documentKeys.all });
        },
    });
}

export function useDocumentAccessLogs(documentId: string) {
    return useQuery({
        queryKey: documentKeys.accessLogs(documentId),
        queryFn: () => getDocumentAccessLogs(documentId),
        enabled: !!documentId,
    });
}

export function useDocumentFolders(organizationId?: string) {
    return useQuery({
        queryKey: documentKeys.folders(organizationId),
        queryFn: () => getDocumentFolders(organizationId),
    });
}

// ============= ALUMNI HOOKS =============

export function useAlumni(params: AlumniListParams = {}) {
    return useQuery({
        queryKey: alumniKeys.list(params),
        queryFn: () => fetchAlumni(params),
    });
}

export function useAlumniMember(id: string | undefined, enabled = true) {
    return useQuery({
        queryKey: alumniKeys.detail(id!),
        queryFn: () => fetchAlumniById(id!),
        enabled: !!id && enabled,
    });
}

export function useCreateAlumni() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: createAlumni,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: alumniKeys.lists() });
            queryClient.invalidateQueries({ queryKey: alumniKeys.stats() });
        },
    });
}

export function useUpdateAlumni() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: UpdateAlumniInput }) =>
            updateAlumni(id, data),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: alumniKeys.detail(variables.id) });
            queryClient.invalidateQueries({ queryKey: alumniKeys.lists() });
        },
    });
}

export function useAddAlumniEmployment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: addAlumniEmployment,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: alumniKeys.all });
        },
    });
}

export function useRecordAlumniDonation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: recordAlumniDonation,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: alumniKeys.donations({}) });
            queryClient.invalidateQueries({ queryKey: alumniKeys.donationStats() });
        },
    });
}

export function useAlumniDonations(params: DonationListParams = {}) {
    return useQuery({
        queryKey: alumniKeys.donations(params),
        queryFn: () => fetchAlumniDonations(params),
    });
}

export function useAlumniDonationStats(year?: number) {
    return useQuery({
        queryKey: alumniKeys.donationStats(year),
        queryFn: () => getAlumniDonationStats(year),
    });
}

export function useCreateAlumniEvent() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: CreateAlumniEventInput) => createAlumniEvent(input, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: alumniKeys.events({}) });
        },
    });
}

export function useAlumniEvents(params: EventListParams = {}) {
    return useQuery({
        queryKey: alumniKeys.events(params),
        queryFn: () => fetchAlumniEvents(params),
    });
}

export function useAlumniStatistics() {
    return useQuery({
        queryKey: alumniKeys.stats(),
        queryFn: getAlumniStatistics,
    });
}
