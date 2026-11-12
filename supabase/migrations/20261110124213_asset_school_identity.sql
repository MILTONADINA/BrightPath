-- FR-004 (BP-BLUEPRINT-0751-001, feature 59): an asset's identity (asset code,
-- barcode, serial) is unique within a school leaf, not across the tenant. Two
-- schools of one group may both hold the same barcode; one school may not.
--
-- Forward-only. The tenant-wide asset_code key is replaced by a leaf-scoped key;
-- that relaxes only cross-school collisions, so existing rows always satisfy it.
-- The barcode and serial indexes are new: if a school already holds duplicates
-- they fail loudly here and must be resolved by the school before this migration
-- is applied (no row is merged, dropped or rewritten by this file).

DROP INDEX IF EXISTS public.assets_tenant_id_asset_code_key;

CREATE UNIQUE INDEX IF NOT EXISTS assets_tenant_id_organization_id_asset_code_key
  ON public.assets (tenant_id, organization_id, asset_code);

CREATE UNIQUE INDEX IF NOT EXISTS assets_school_barcode_key
  ON public.assets (tenant_id, organization_id, barcode)
  WHERE barcode IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS assets_school_serial_key
  ON public.assets (tenant_id, organization_id, serial_number)
  WHERE serial_number IS NOT NULL;
