-- BP-PAYMENT-REVERSAL-001 (owner decision LB-06-F04, Option A): a governed,
-- append-only compensating entry that reverses one manual payment.
--
-- Expand-only: two new tables, one trigger function, RLS on both tables. No
-- existing table, column or row is changed. The original payment row is never
-- mutated; its invoice effect is undone by a recorded decrement, and the
-- reversal is requested by one finance user and decided by a different one.
BEGIN;

CREATE TABLE public.payment_reversals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE NO ACTION,
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE NO ACTION,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE NO ACTION,
  amount DECIMAL(15,2) NOT NULL,
  currency VARCHAR(3) NOT NULL,
  payment_method VARCHAR(50) NOT NULL,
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
  CONSTRAINT payment_reversals_tenant_id_key UNIQUE (tenant_id, id),
  CONSTRAINT payment_reversals_idempotency_key UNIQUE (tenant_id, idempotency_key),
  CONSTRAINT payment_reversals_amount_check CHECK (amount > 0),
  CONSTRAINT payment_reversals_currency_check CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT payment_reversals_method_check
    CHECK (payment_method IN ('cash', 'cheque', 'bank_transfer')),
  CONSTRAINT payment_reversals_reason_check
    CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  CONSTRAINT payment_reversals_status_check
    CHECK (status IN ('requested', 'applied', 'rejected')),
  CONSTRAINT payment_reversals_digest_check
    CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  CONSTRAINT payment_reversals_decision_check CHECK (
    (status = 'requested' AND decided_by IS NULL AND decided_at IS NULL)
    OR (status IN ('applied', 'rejected')
        AND decided_by IS NOT NULL AND decided_at IS NOT NULL)
  ),
  -- Separation of duties is also enforced below the application: the person
  -- who requested a reversal can never be the person who decides it.
  CONSTRAINT payment_reversals_separation_check
    CHECK (decided_by IS NULL OR decided_by <> requested_by)
);

-- At most one live (requested or applied) reversal per payment; a rejected
-- request does not block a later, correctly prepared one.
CREATE UNIQUE INDEX payment_reversals_one_live_per_payment
  ON public.payment_reversals (tenant_id, payment_id)
  WHERE status IN ('requested', 'applied');
CREATE INDEX payment_reversals_payment_idx
  ON public.payment_reversals (payment_id);

CREATE TABLE public.payment_reversal_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  reversal_id UUID NOT NULL,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE NO ACTION,
  amount DECIMAL(15,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT payment_reversal_allocations_reversal_fkey
    FOREIGN KEY (tenant_id, reversal_id)
    REFERENCES public.payment_reversals(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT payment_reversal_allocations_invoice_key
    UNIQUE (reversal_id, invoice_id),
  CONSTRAINT payment_reversal_allocations_amount_check CHECK (amount > 0)
);
CREATE INDEX payment_reversal_allocations_invoice_idx
  ON public.payment_reversal_allocations (invoice_id);

-- Retained records: a reversal is never deleted, and once decided its facts
-- are fixed. Only the requested -> applied/rejected decision may change, and
-- only its decision columns and updated_at.
CREATE OR REPLACE FUNCTION public.bpa_payment_reversal_guard()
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
    RAISE EXCEPTION 'a decided payment reversal is immutable'
      USING ERRCODE = '23514';
  END IF;
  IF (to_jsonb(NEW) - ARRAY['status', 'decided_by', 'decided_at', 'decision_note', 'updated_at'])
     <> (to_jsonb(OLD) - ARRAY['status', 'decided_by', 'decided_at', 'decision_note', 'updated_at'])
  THEN
    RAISE EXCEPTION 'payment reversal facts are immutable; only the decision may change'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_payment_reversal_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER payment_reversals_guard
BEFORE UPDATE OR DELETE ON public.payment_reversals
FOR EACH ROW EXECUTE FUNCTION public.bpa_payment_reversal_guard();

-- Allocation rows are the append-only effect record: no update, no delete.
CREATE OR REPLACE FUNCTION public.bpa_payment_reversal_allocation_reject()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION '% is a retained record (%)', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '23514';
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_payment_reversal_allocation_reject() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER payment_reversal_allocations_immutable
BEFORE UPDATE OR DELETE ON public.payment_reversal_allocations
FOR EACH ROW EXECUTE FUNCTION public.bpa_payment_reversal_allocation_reject();

-- Deny-all to client roles. The backend uses service_role, which bypasses RLS
-- and carries the explicit tenant and school predicates in application code.
ALTER TABLE public.payment_reversals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_reversal_allocations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.payment_reversals FROM anon, authenticated;
REVOKE ALL ON public.payment_reversal_allocations FROM anon, authenticated;

DROP POLICY IF EXISTS payment_reversals_deny_direct ON public.payment_reversals;
CREATE POLICY payment_reversals_deny_direct ON public.payment_reversals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS payment_reversal_allocations_deny_direct ON public.payment_reversal_allocations;
CREATE POLICY payment_reversal_allocations_deny_direct ON public.payment_reversal_allocations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Append-only means immune to TRUNCATE, not only to row UPDATE/DELETE: row
-- triggers do not fire on TRUNCATE, and service_role holds Supabase's default
-- ALL. Two layers, each failing closed on its own: no role that serves clients
-- or the backend holds TRUNCATE, and a statement-level BEFORE TRUNCATE trigger
-- raises for every other role, the table owner included.
REVOKE TRUNCATE ON public.payment_reversals FROM service_role, authenticated, anon;
REVOKE TRUNCATE ON public.payment_reversal_allocations FROM service_role, authenticated, anon;

CREATE OR REPLACE FUNCTION public.bpa_payment_reversal_reject_truncate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION '% is a retained record (TRUNCATE)', TG_TABLE_NAME
    USING ERRCODE = '23514';
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_payment_reversal_reject_truncate() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER payment_reversals_no_truncate
BEFORE TRUNCATE ON public.payment_reversals
FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_payment_reversal_reject_truncate();

CREATE TRIGGER payment_reversal_allocations_no_truncate
BEFORE TRUNCATE ON public.payment_reversal_allocations
FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_payment_reversal_reject_truncate();

COMMIT;
