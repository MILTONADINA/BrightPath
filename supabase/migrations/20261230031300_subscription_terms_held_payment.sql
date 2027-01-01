-- J111: a payment that arrives for terms whose features are now priced in
-- another currency is kept, the terms stay pending and the case is marked for
-- reconciliation. Forward recovery: a later migration, never an edit of this
-- one; the columns are nullable and may stay.
ALTER TABLE public.tenant_subscription_terms
  ADD COLUMN held_reason varchar(32) CHECK (held_reason IN ('CURRENCY_MIXED')),
  ADD COLUMN paid_evidence_at timestamptz,
  ADD CONSTRAINT tenant_subscription_terms_held_pair CHECK (
    (held_reason IS NULL) = (paid_evidence_at IS NULL));
