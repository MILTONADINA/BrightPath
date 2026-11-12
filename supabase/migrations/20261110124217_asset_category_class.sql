-- FR-001 (BP-BLUEPRINT-0749-001, feature 59): asset and stock capabilities are
-- enabled per asset class. A category records the closed class it belongs to;
-- enabling ordinary furniture never enables a specialist class.
--
-- Expand, forward-only. Existing categories have no class (NULL); the NOT VALID
-- check does not reject them, and no class is guessed or backfilled. The closed
-- vocabulary here must match ASSET_CLASS_CODES in
-- backend/src/assets/asset-class-enablement.helper.ts.

ALTER TABLE public.asset_categories
  ADD COLUMN IF NOT EXISTS asset_class_code VARCHAR(40);

ALTER TABLE public.asset_categories
  ADD CONSTRAINT asset_categories_asset_class_code_check
    CHECK (
      asset_class_code IS NULL
      OR asset_class_code IN (
        'ORDINARY_FURNITURE',
        'MEDICAL',
        'LABORATORY',
        'FOOD',
        'HAZARDOUS'
      )
    ) NOT VALID;
