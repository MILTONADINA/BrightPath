-- A provider reference identifies one attempt, not the invoice collection slot.
-- The older uniq_subscription_payment_reference index therefore permits two
-- providers to insert different pending references for the same invoice.
-- Provider initiators reserve a pending row before dispatch; make that claim a
-- database invariant so separate Edge isolates cannot both reach a live effect.

CREATE UNIQUE INDEX IF NOT EXISTS
  uniq_subscription_payments_one_pending_per_invoice
  ON public.subscription_payments (tenant_id, invoice_id)
  WHERE status = 'pending' AND invoice_id IS NOT NULL;

COMMENT ON INDEX
  public.uniq_subscription_payments_one_pending_per_invoice IS
  'At most one live provider collection may reserve a subscription invoice';
