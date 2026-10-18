-- Preserve paid value while repairing any pre-existing overpaid rows.
UPDATE public.mess_bills
SET amount_paid = COALESCE(amount_paid, 0),
    total_amount = GREATEST(total_amount, COALESCE(amount_paid, 0));

UPDATE public.mess_bills
SET payment_status = CASE
  WHEN amount_paid >= total_amount THEN 'paid'
  WHEN amount_paid > 0 THEN 'partial'
  ELSE 'pending'
END;

ALTER TABLE public.mess_bills
  ALTER COLUMN amount_paid SET DEFAULT 0,
  ALTER COLUMN amount_paid SET NOT NULL,
  ALTER COLUMN payment_status SET DEFAULT 'pending',
  ALTER COLUMN payment_status SET NOT NULL;

ALTER TABLE public.mess_bills
  DROP CONSTRAINT IF EXISTS mess_bills_amount_paid_lte_total;
ALTER TABLE public.mess_bills
  ADD CONSTRAINT mess_bills_amount_paid_lte_total
  CHECK (
    total_amount >= 0
    AND amount_paid >= 0
    AND amount_paid <= total_amount
  );

CREATE OR REPLACE FUNCTION public.derive_mess_bill_payment_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.amount_paid := COALESCE(NEW.amount_paid, 0);
  NEW.payment_status := CASE
    WHEN NEW.amount_paid >= NEW.total_amount THEN 'paid'
    WHEN NEW.amount_paid > 0 THEN 'partial'
    ELSE 'pending'
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS derive_mess_bill_payment_status_trigger
  ON public.mess_bills;
CREATE TRIGGER derive_mess_bill_payment_status_trigger
BEFORE INSERT OR UPDATE ON public.mess_bills
FOR EACH ROW EXECUTE FUNCTION public.derive_mess_bill_payment_status();
