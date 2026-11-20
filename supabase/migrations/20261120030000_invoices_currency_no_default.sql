-- Feature 19 FR-009 (INV-MONEY-006): no currency is a compiled-in default.
-- An invoice is created in an explicit currency chosen by the server from the
-- fee version or the tenant, never silently KES. Legacy rows keep their value;
-- a legacy NULL currency stays NULL and is refused by the ledger, so the
-- column is not made NOT NULL here. New inserts must name a currency.
ALTER TABLE public.invoices ALTER COLUMN currency DROP DEFAULT;

CREATE OR REPLACE FUNCTION public.invoices_require_explicit_currency()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.currency IS NULL OR NEW.currency !~ '^[A-Z]{3}$' THEN
    RAISE EXCEPTION 'invoices.currency must be an explicit ISO 4217 code'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS invoices_require_explicit_currency ON public.invoices;
CREATE TRIGGER invoices_require_explicit_currency
  BEFORE INSERT ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.invoices_require_explicit_currency();
