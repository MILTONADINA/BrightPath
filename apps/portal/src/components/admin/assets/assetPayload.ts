import type { AssetInsert } from '@/hooks/useAssets';
import type { AssetFormData } from './assetSchema';

const optionalText = (value: string | undefined): string | undefined =>
    value === '' || value === undefined ? undefined : value;

/**
 * Map validated asset-form values onto the POST/PATCH /assets request body.
 *
 * The result is also a valid `AssetUpdate` (every field there is optional), so
 * create and edit submit the same shape.
 *
 * Two backend rules are encoded here rather than papered over with a cast:
 *  - class-validator's @IsOptional() only skips null/undefined, NOT '' — an
 *    emptied text input must therefore leave the body entirely (axios drops
 *    `undefined` properties when it serialises the JSON), or @IsDateString /
 *    @IsUUID / @IsExactMoney reject the empty string.
 *  - the global pipe runs whitelist + forbidNonWhitelisted, so every key here
 *    must exist on CreateAssetDto/UpdateAssetDto
 *    (backend/src/assets/dto/assets.dto.ts). Building the body field by field
 *    keeps that checkable by the compiler; a `Record<string, string>` built
 *    from Object.entries() cannot be checked against the DTO at all.
 */
export function toAssetPayload(data: AssetFormData): AssetInsert {
    return {
        asset_name: data.asset_name,
        asset_code: data.asset_code,
        asset_category_id: data.asset_category_id,
        description: optionalText(data.description),
        serial_number: optionalText(data.serial_number),
        manufacturer: optionalText(data.manufacturer),
        model: optionalText(data.model),
        purchase_date: optionalText(data.purchase_date),
        // Already normalised to an exact decimal string by assetSchema
        // (INV-MONEY-002) — pass those digits through untouched.
        purchase_price: optionalText(data.purchase_price),
        supplier: optionalText(data.supplier),
        location: optionalText(data.location),
        condition: data.condition,
        status: data.status,
    };
}
