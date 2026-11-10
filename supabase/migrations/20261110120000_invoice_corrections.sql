-- BP-FIN-CORRECTION-001 (M2, first school portal v1).
-- A correction reduces the amount owed on one invoice. It is a reasoned, retained
-- request that a different finance approver decides; approval appends the effect.
-- The original invoice, its payments and this request are never edited or deleted.
-- Refund, credit, waiver and discount events have no own endpoints in V1 and go
-- through this record with a reason and a separate approver (OWNER-FINANCE-001).
--
-- Expand-only: one new table, one trigger function, RLS on the table. No existing
-- table, column or row is changed.
BEGIN;

CREATE TABLE public.invoice_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE NO ACTION,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE NO ACTION,
  amount DECIMAL(15,2) NOT NULL,
  currency VARCHAR(3) NOT NULL,
  base_balance DECIMAL(15,2) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'requested',
  idempotency_key VARCHAR(200) NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  requested_by UUID NOT NULL,
  decided_by UUID,
  decided_at TIMESTAMPTZ,
  decision_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT invoice_corrections_tenant_id_key UNIQUE (tenant_id, id),
  CONSTRAINT invoice_corrections_idempotency_key UNIQUE (tenant_id, idempotency_key),
  CONSTRAINT invoice_corrections_amount_check CHECK (amount > 0),
  CONSTRAINT invoice_corrections_base_balance_check CHECK (base_balance >= amount),
  CONSTRAINT invoice_corrections_currency_check CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT invoice_corrections_reason_check
    CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  CONSTRAINT invoice_corrections_status_check
    CHECK (status IN ('requested', 'applied', 'rejected')),
  CONSTRAINT invoice_corrections_digest_check
    CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  CONSTRAINT invoice_corrections_decision_check CHECK (
    (status = 'requested' AND decided_by IS NULL AND decided_at IS NULL)
    OR (status IN ('applied', 'rejected')
        AND decided_by IS NOT NULL AND decided_at IS NOT NULL)
  ),
  -- The preparer of a correction can never be its approver, below the application.
  CONSTRAINT invoice_corrections_separation_check
    CHECK (decided_by IS NULL OR decided_by <> requested_by)
);

CREATE INDEX invoice_corrections_invoice_idx
  ON public.invoice_corrections (invoice_id);

-- Retained record: rows are never deleted, and once decided the facts are fixed.
-- Only the requested -> applied decision (and its decision columns) may change.
CREATE OR REPLACE FUNCTION public.bpa_invoice_correction_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION '% is a retained record (DELETE)', TG_TABLE_NAME
      USING ERRCODE = '23514';
  END IF;
  IF OLD.status <> 'requested' THEN
    RAISE EXCEPTION 'a decided invoice correction is immutable'
      USING ERRCODE = '23514';
  END IF;
  IF (to_jsonb(NEW) - ARRAY['status', 'decided_by', 'decided_at', 'decision_note', 'updated_at'])
     <> (to_jsonb(OLD) - ARRAY['status', 'decided_by', 'decided_at', 'decision_note', 'updated_at'])
  THEN
    RAISE EXCEPTION 'invoice correction facts are immutable; only the decision may change'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_invoice_correction_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER invoice_corrections_guard
BEFORE UPDATE OR DELETE ON public.invoice_corrections
FOR EACH ROW EXECUTE FUNCTION public.bpa_invoice_correction_guard();

-- Deny-all to client roles. The backend uses service_role, which bypasses RLS and
-- carries the explicit tenant and school predicates in application code.
ALTER TABLE public.invoice_corrections ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.invoice_corrections FROM anon, authenticated;

DROP POLICY IF EXISTS invoice_corrections_deny_direct ON public.invoice_corrections;
CREATE POLICY invoice_corrections_deny_direct ON public.invoice_corrections
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
