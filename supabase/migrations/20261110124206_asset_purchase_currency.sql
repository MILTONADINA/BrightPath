-- FR-015 (BP-BLUEPRINT-0750/0751/0752/0754/0755-001, feature 59): every money
-- figure carries its ISO-4217 currency on the same row, and totals are never
-- formed across currencies.
--
-- Expand step, forward-only. Legacy assets priced before this migration have a
-- NULL purchase_currency; the NOT VALID check does not reject them, but every
-- new or updated row that sets purchase_price must now carry a valid currency,
-- so no money figure is ever stored without its currency from here on. The
-- currency is never guessed or defaulted (no currency conversion in backfill).

ALTER TABLE public.assets
  ADD COLUMN IF NOT EXISTS purchase_currency CHAR(3);

ALTER TABLE public.assets
  ADD CONSTRAINT assets_purchase_currency_format_check
    CHECK (purchase_currency IS NULL OR purchase_currency ~ '^[A-Z]{3}$') NOT VALID;

ALTER TABLE public.assets
  ADD CONSTRAINT assets_purchase_money_has_currency_check
    CHECK (purchase_price IS NULL OR purchase_currency IS NOT NULL) NOT VALID;
