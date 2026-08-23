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
    // @db.Decimal + @IsExactMoney: exact decimal STRING on the wire, both
    // directions (INV-MONEY-002). Never a JSON number.
    purchase_price?: string;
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

/**
 * REQUEST bodies for POST/PATCH /assets.
 *
 * These mirror CreateAssetDto / UpdateAssetDto (backend/src/assets/dto/assets.dto.ts)
 * field for field, because the backend validates them with the global
 * whitelist + forbidNonWhitelisted pipe: any key the DTO does not declare 400s
 * the whole request. `category_id`, `warranty_expiry` and `assignment_notes`
 * were declared here but exist on no asset DTO, so anything that populated
 * them was a guaranteed 400.
 *
 * `status` and `condition` are `VarChar(50)` columns (schema.prisma) guarded by
 * plain @IsString/@MaxLength(50) — the DB default is `in_use`/`good` and the
 * asset form offers in_use/in_storage/under_repair/disposed/missing and
 * new/good/fair/poor/damaged/disposed. The narrower unions previously written
 * here ('available' | 'assigned' | …) matched neither the DB nor any UI, so
 * they described values the platform never sends.
 */
export interface AssetInsert {
    asset_name: string;
    asset_code?: string;
    asset_category_id?: string;
    description?: string;
    serial_number?: string;
    model?: string;
    manufacturer?: string;
    purchase_date?: string;
    // @db.Decimal + @IsExactMoney: exact decimal STRING on the wire, both
    // directions (INV-MONEY-002). Never a JSON number.
    purchase_price?: string;
    current_value?: string;
    supplier?: string;
    status?: string;
    condition?: string;
    location?: string;
    organization_id?: string;
}

export interface AssetUpdate {
    asset_name?: string;
    asset_code?: string;
    asset_category_id?: string;
    description?: string;
    serial_number?: string;
    model?: string;
    manufacturer?: string;
    purchase_date?: string;
    // @db.Decimal + @IsExactMoney: exact decimal STRING on the wire, both
    // directions (INV-MONEY-002). Never a JSON number.
    purchase_price?: string;
    current_value?: string;
    supplier?: string;
    status?: string;
    condition?: string;
    location?: string;
    organization_id?: string;
}
