import * as z from 'zod';
import { isExactMoney, normalizeExactMoney } from '@/lib/exact-money';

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
    // INV-MONEY-002: assets.purchase_price is @db.Decimal and CreateAssetDto
    // guards it with @IsExactMoney, which REJECTS a JSON number — the wire
    // value must be an exact decimal string. The <input> already holds the
    // user's typed text, so normalise those digits instead of round-tripping
    // them through a float; anything that cannot be stored exactly at 2dp
    // fails the field rather than being silently rounded.
    // An emptied <input type="number"> still emits '' — strip it to undefined
    // so the backend's @IsOptional() skips the field (it would turn into 0
    // under a coercing schema, silently recording a $0 asset).
    purchase_price: z.preprocess(
        (v) => {
            if (v === '' || v === null || v === undefined) return undefined;
            // Keep the raw value when it cannot be normalised so the string
            // schema reports it as invalid instead of dropping the field.
            return normalizeExactMoney(v) ?? v;
        },
        z
            .string()
            .refine(isExactMoney, {
                message: 'Enter an amount with at most 2 decimal places',
            })
            .optional(),
    ),
    supplier: z.string().optional(),
    location: z.string().optional(),
    condition: z.enum(['new', 'good', 'fair', 'poor', 'damaged', 'disposed']),
    status: z.enum(['in_use', 'in_storage', 'under_repair', 'disposed', 'missing']),
});

export type AssetFormData = z.infer<typeof assetSchema>;

/**
 * Seed the purchase-price text input from a stored asset.
 *
 * `assets.purchase_price` is `@db.Decimal(12,2)`, so the API returns it as an
 * exact decimal STRING. Keep those digits verbatim — parsing them into a float
 * to re-render them is the round-trip `@IsExactMoney` exists to prevent.
 */
export function assetPriceText(value: string | number | null | undefined): string | undefined {
    return value === null || value === undefined ? undefined : String(value);
}
