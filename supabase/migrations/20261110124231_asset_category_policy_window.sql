-- FR-003 (BP-BLUEPRINT-0750-001, feature 59): a category must carry the unit,
-- currency, maintenance/inspection rule, data class and effective window before
-- an operation that needs them may run. Missing values are never defaulted: the
-- service denies with a typed reason (ASSET.POLICY.INCOMPLETE).
--
-- Expand, forward-only. Every column is nullable and NULL means "not configured",
-- so existing categories keep their rows and simply fail closed until the school
-- supplies the values. The effective window is validated the same way as the
-- class vocabulary: a CHECK that only rejects inverted windows.

ALTER TABLE public.asset_categories
  ADD COLUMN IF NOT EXISTS measure_unit VARCHAR(20),
  ADD COLUMN IF NOT EXISTS valuation_currency CHAR(3),
  ADD COLUMN IF NOT EXISTS maintenance_rule VARCHAR(40),
  ADD COLUMN IF NOT EXISTS data_class VARCHAR(40),
  ADD COLUMN IF NOT EXISTS effective_from DATE,
  ADD COLUMN IF NOT EXISTS effective_to DATE;

ALTER TABLE public.asset_categories
  ADD CONSTRAINT asset_categories_valuation_currency_check
    CHECK (valuation_currency IS NULL OR valuation_currency ~ '^[A-Z]{3}$') NOT VALID;

ALTER TABLE public.asset_categories
  ADD CONSTRAINT asset_categories_effective_window_check
    CHECK (
      effective_from IS NULL
      OR effective_to IS NULL
      OR effective_from < effective_to
    ) NOT VALID;
