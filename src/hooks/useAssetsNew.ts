/**
 * Asset Management Hooks - MIGRATED TO BACKEND API
 * Managing school assets, inventory, and assignments
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { prodConsole } from '@/lib/production-logger';

interface ApiError {
    response?: { status?: number };
    message?: string;
}

// Backend API response types
interface AssetCategory {
    id: string;
    category_name: string;
    description?: string;
    tenant_id: string;
    created_at: string;
    updated_at: string;
}

interface Asset {
    id: string;
    asset_name: string;
    description?: string;
    serial_number?: string;
    model?: string;
    manufacturer?: string;
    purchase_date?: string;
    purchase_price?: number;
    warranty_expiry?: string;
    status: 'available' | 'assigned' | 'maintenance' | 'retired';
    condition: 'excellent' | 'good' | 'fair' | 'poor';
    location?: string;
    category_id?: string;
    assigned_to?: string;
    assignment_notes?: string;
    tenant_id: string;
    created_at: string;
    updated_at: string;
    // Relations
    asset_categories?: AssetCategory;
}

interface AssetStats {
    total: number;
    available: number;
    assigned: number;
    maintenance: number;
    retired: number;
    byCategory: Array<{
        categoryId: string;
        categoryName: string;
        count: number;
    }>;
}

interface AssetsResponse {
    data: Asset[];
    meta: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
        hasNextPage: boolean;
        hasPreviousPage: boolean;
    };
}

export interface AssetCategoryInsert {
    category_name: string;
    description?: string;
}

export interface AssetInsert {
    asset_name: string;
    description?: string;
    serial_number?: string;
    model?: string;
    manufacturer?: string;
    purchase_date?: string;
    purchase_price?: number;
    warranty_expiry?: string;
    status?: 'available' | 'assigned' | 'maintenance' | 'retired';
    condition?: 'excellent' | 'good' | 'fair' | 'poor';
    location?: string;
    category_id?: string;
}

export interface AssetUpdate {
    asset_name?: string;
    description?: string;
    serial_number?: string;
    model?: string;
    manufacturer?: string;
    purchase_date?: string;
    purchase_price?: number;
    warranty_expiry?: string;
    status?: 'available' | 'assigned' | 'maintenance' | 'retired';
    condition?: 'excellent' | 'good' | 'fair' | 'poor';
    location?: string;
    category_id?: string;
    assignment_notes?: string;
}

// ============================================================================
// ASSET CATEGORIES
// ============================================================================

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

    return useMutation({
        mutationFn: async (category: AssetCategoryInsert): Promise<AssetCategory> => {
            try {
                const response = await backendApi.post<AssetCategory>('/assets/categories', category);
                return response.data;
            } catch (error) {
                prodConsole.error('Failed to create asset category:', error);
                throw error;
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['asset-categories'] });
            toast.success('Asset category created');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create category: ${error.message}`);
        },
    });
};

// ============================================================================
// ASSETS
// ============================================================================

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

export const useCreateAsset = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (asset: AssetInsert): Promise<Asset> => {
            try {
                const response = await backendApi.post<Asset>('/assets', asset);
                return response.data;
            } catch (error) {
                prodConsole.error('Failed to create asset:', error);
                throw error;
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['assets'] });
            toast.success('Asset created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create asset: ${error.message}`);
        },
    });
};

export const useUpdateAsset = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, updates }: { id: string; updates: AssetUpdate }): Promise<Asset> => {
            try {
                const response = await backendApi.patch<Asset>(`/assets/${id}`, updates);
                return response.data;
            } catch (error) {
                prodConsole.error('Failed to update asset:', error);
                throw error;
            }
        },
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['assets'] });
            queryClient.invalidateQueries({ queryKey: ['asset', result.id] });
            toast.success('Asset updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update asset: ${error.message}`);
        },
    });
};

export const useDeleteAsset = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string): Promise<{ id: string }> => {
            try {
                await backendApi.delete(`/assets/${id}`);
                return { id };
            } catch (error) {
                prodConsole.error('Failed to delete asset:', error);
                throw error;
            }
        },
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['assets'] });
            queryClient.invalidateQueries({ queryKey: ['asset', result.id] });
            toast.success('Asset deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete asset: ${error.message}`);
        },
    });
};

// ============================================================================
// ASSET ASSIGNMENTS
// ============================================================================

export const useAssignAsset = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ 
            assetId, 
            assignedTo, 
            notes 
        }: { 
            assetId: string; 
            assignedTo: string; 
            notes?: string; 
        }): Promise<Asset> => {
            try {
                const response = await backendApi.post<Asset>(`/assets/${assetId}/assign`, {
                    assigned_to: assignedTo,
                    notes,
                });
                return response.data;
            } catch (error) {
                prodConsole.error('Failed to assign asset:', error);
                throw error;
            }
        },
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['assets'] });
            queryClient.invalidateQueries({ queryKey: ['asset', result.id] });
            toast.success('Asset assigned successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to assign asset: ${error.message}`);
        },
    });
};

export const useUnassignAsset = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (assetId: string): Promise<Asset> => {
            try {
                const response = await backendApi.post<Asset>(`/assets/${assetId}/unassign`, {});
                return response.data;
            } catch (error) {
                prodConsole.error('Failed to unassign asset:', error);
                throw error;
            }
        },
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['assets'] });
            queryClient.invalidateQueries({ queryKey: ['asset', result.id] });
            toast.success('Asset unassigned successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to unassign asset: ${error.message}`);
        },
    });
};

export const useTransferAssets = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (transfers: Array<{ 
            asset_id: string; 
            to_user: string; 
            to_location?: string; 
        }>): Promise<Asset[]> => {
            try {
                const response = await backendApi.post<Asset[]>('/assets/transfer', { transfers });
                return response.data;
            } catch (error) {
                prodConsole.error('Failed to transfer assets:', error);
                throw error;
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['assets'] });
            toast.success('Assets transferred successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to transfer assets: ${error.message}`);
        },
    });
};

// ============================================================================
// STATISTICS
// ============================================================================

export const useAssetStats = () => {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['asset-stats', profile?.tenant_id],
        queryFn: async (): Promise<AssetStats | null> => {
            if (!profile?.tenant_id) {
                return null;
            }
            
            try {
                const response = await backendApi.get<AssetStats>('/assets/stats/overview');
                return response.data;
            } catch (error) {
                prodConsole.error('Failed to fetch asset stats:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};

// Re-export types for backward compatibility
export type {
    Asset,
    AssetCategory,
    AssetInsert,
    AssetUpdate,
    AssetStats,
};
