/**
 * Assets - shared types
 */

export interface ApiError {
    response?: { status?: number };
    message?: string;
}

export interface AssetCategory {
    id: string;
    category_name: string;
    description?: string;
    tenant_id: string;
    created_at: string;
    updated_at: string;
}

export interface Asset {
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

export interface AssetStats {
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

export interface AssetsResponse {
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
