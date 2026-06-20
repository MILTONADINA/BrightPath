import * as z from 'zod';

// Extracted from AssetForm so the component file only exports components
// (react-refresh/only-export-components). Mirrors the addStaffSchema pattern.
export const assetSchema = z.object({
    asset_name: z.string().min(1, 'Asset name is required'),
    asset_code: z.string().min(1, 'Asset code is required'),
    asset_category_id: z.string().min(1, 'Category is required'),
    description: z.string().optional(),
    serial_number: z.string().optional(),
    manufacturer: z.string().optional(),
    model: z.string().optional(),
    // An emptied <input type="date"> emits '' — strip it to undefined so the
    // backend's @IsOptional()+@IsDateString() skips it instead of rejecting ''.
    purchase_date: z.preprocess(
        (v) => (v === '' ? undefined : v),
        z.string().optional(),
    ),
    // An emptied <input type="number"> emits '' — z.coerce.number would turn
    // that into 0 (silently recording a $0 asset). Strip '' to undefined first.
    purchase_price: z.preprocess(
        (v) => (v === '' || v === null ? undefined : v),
        z.coerce.number().optional(),
    ),
    supplier: z.string().optional(),
    location: z.string().optional(),
    condition: z.enum(['new', 'good', 'fair', 'poor', 'damaged', 'disposed']),
    status: z.enum(['in_use', 'in_storage', 'under_repair', 'disposed', 'missing']),
});

export type AssetFormData = z.infer<typeof assetSchema>;
