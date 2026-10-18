/**
 * Assets - categories and asset queries
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { prodConsole } from '@/lib/production-logger';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import type {
    ApiError,
    Asset,
    AssetCategory,
    AssetCategoryInsert,
    AssetsResponse,
} from './types';

export const useAssetCategories = () => {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['asset-categories', profile?.tenant_id],
        queryFn: async (): Promise<AssetCategory[]> => {
            if (!profile?.tenant_id) {
                return [];
            }

            try {
                const response = await backendApi.get<AssetCategory[]>('/assets/categories');
                return response.data || [];
            } catch (error) {
                prodConsole.error('Failed to fetch asset categories:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useCreateAssetCategory = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (category: AssetCategoryInsert): Promise<AssetCategory> => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "create", "asset_categories");

            const response = await backendApi.post<AssetCategory>('/assets/categories', category);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "asset_category.created",
                entityType: "asset_category",
                entityId: response.data.id,
                details: { name: category.category_name },
            });

            return response.data;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['asset-categories'] });
            toast.success('Asset category created');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create category: ${error.message}`);
        },
    });
};

export const useAssets = (filters?: {
    categoryId?: string;
    status?: string;
    assignedTo?: string;
    search?: string;
    page?: number;
    limit?: number;
}) => {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['assets', filters, profile?.tenant_id],
        queryFn: async (): Promise<AssetsResponse> => {
            if (!profile?.tenant_id) {
                return {
                    data: [],
                    meta: {
                        total: 0,
                        page: 1,
                        limit: 20,
                        totalPages: 0,
                        hasNextPage: false,
                        hasPreviousPage: false
                    }
                };
            }

            try {
                const params = new URLSearchParams();
                if (filters?.categoryId) params.append('category_id', filters.categoryId);
                if (filters?.status) params.append('status', filters.status);
                if (filters?.assignedTo) params.append('assigned_to', filters.assignedTo);
                if (filters?.search) params.append('search', filters.search);
                if (filters?.page) params.append('page', filters.page.toString());
                if (filters?.limit) params.append('limit', filters.limit.toString());

                const response = await backendApi.get<AssetsResponse>(`/assets?${params.toString()}`);
                return response.data;
            } catch (error) {
                prodConsole.error('Failed to fetch assets:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useAsset = (id: string) => {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['asset', id, profile?.tenant_id],
        queryFn: async (): Promise<Asset | null> => {
            if (!profile?.tenant_id || !id) {
                return null;
            }

            try {
                const response = await backendApi.get<Asset>(`/assets/${id}`);
                return response.data;
            } catch (error: unknown) {
                const apiError = error as ApiError;
                if (apiError.response?.status === 404) {
                    return null;
                }
                prodConsole.error('Failed to fetch asset:', error);
                throw error;
            }
        },
        enabled: !!id && !!profile?.tenant_id,
    });
};
