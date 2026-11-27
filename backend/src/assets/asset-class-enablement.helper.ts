import { ForbiddenException } from '@nestjs/common';

/**
 * Closed asset-class vocabulary (FR-001). Must match the migration CHECK in
 * supabase/migrations/20261110124217_asset_category_class.sql.
 */
export const ASSET_CLASS_CODES = [
  'ORDINARY_FURNITURE',
  'MEDICAL',
  'LABORATORY',
  'FOOD',
  'HAZARDOUS',
] as const;

export type AssetClassCode = (typeof ASSET_CLASS_CODES)[number];

/**
 * Only ordinary furniture is enabled. Each specialist class (medical,
 * laboratory, food, hazardous) stays denied until its own accounting, safety,
 * custody and access contract is supplied and approved; none has been, so none
 * is enabled. Enabling one class never enables another.
 */
const ENABLED_ASSET_CLASSES: ReadonlySet<string> = new Set<AssetClassCode>([
  'ORDINARY_FURNITURE',
]);

/**
 * True only for a known class that is enabled. Unknown codes are not enabled,
 * and a missing class (NULL, a legacy category not yet classified) is not
 * enabled either: it fails closed, with no automatic mapping (CTO decision).
 */
export function isAssetClassEnabled(code: string | null): boolean {
  return code !== null && ENABLED_ASSET_CLASSES.has(code);
}

/**
 * Refuses an operation on a class that is not enabled, with the typed reason
 * ASSET.CLASS.NOT_ENABLED. The denial names the class only; it carries no school
 * or record identifier.
 */
export function assertAssetClassEnabled(code: string | null): void {
  if (!isAssetClassEnabled(code)) {
    throw new ForbiddenException({
      code: 'ASSET.CLASS.NOT_ENABLED',
      message: 'This kind of asset or stock is not enabled for your school.',
      asset_class: code,
    });
  }
}
