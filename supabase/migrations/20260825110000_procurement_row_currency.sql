-- Procurement money must retain the unit it was authored in. Existing NULL
-- rows are intentionally NOT backfilled: the tenant's current setting cannot
-- reveal a historical denomination after a supported currency change.
ALTER TABLE public.purchase_requisitions
  ADD COLUMN IF NOT EXISTS currency varchar(3);
ALTER TABLE public.purchase_orders
  ADD COLUMN IF NOT EXISTS currency varchar(3);

ALTER TABLE public.purchase_requisitions
  DROP CONSTRAINT IF EXISTS purchase_requisitions_currency_iso;
ALTER TABLE public.purchase_requisitions
  ADD CONSTRAINT purchase_requisitions_currency_iso
  CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$');
ALTER TABLE public.purchase_orders
  DROP CONSTRAINT IF EXISTS purchase_orders_currency_iso;
ALTER TABLE public.purchase_orders
  ADD CONSTRAINT purchase_orders_currency_iso
  CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$');

CREATE OR REPLACE FUNCTION public.stamp_procurement_currency()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.currency IS DISTINCT FROM OLD.currency THEN
      RAISE EXCEPTION 'Procurement currency is immutable';
    END IF;
    RETURN NEW;
  END IF;

  -- The row unit is server-derived on every future insert. Never trust a
  -- caller-supplied label and never reinterpret a legacy NULL on UPDATE.
  SELECT upper(t.currency) INTO NEW.currency
  FROM public.tenants t
  WHERE t.id = NEW.tenant_id;
  IF NEW.currency IS NULL OR NEW.currency !~ '^[A-Z]{3}$' THEN
    RAISE EXCEPTION 'A valid tenant procurement currency is required';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stamp_purchase_requisition_currency
  ON public.purchase_requisitions;
CREATE TRIGGER stamp_purchase_requisition_currency
BEFORE INSERT OR UPDATE OF currency ON public.purchase_requisitions
FOR EACH ROW EXECUTE FUNCTION public.stamp_procurement_currency();

DROP TRIGGER IF EXISTS stamp_purchase_order_currency
  ON public.purchase_orders;
CREATE TRIGGER stamp_purchase_order_currency
BEFORE INSERT OR UPDATE OF currency ON public.purchase_orders
FOR EACH ROW EXECUTE FUNCTION public.stamp_procurement_currency();

COMMENT ON COLUMN public.purchase_requisitions.currency IS
  'Immutable ISO-4217 unit; NULL only on legacy rows whose unit is unknowable.';
COMMENT ON COLUMN public.purchase_orders.currency IS
  'Immutable ISO-4217 unit; NULL only on legacy rows whose unit is unknowable.';
