-- FR-006 (BP-BLUEPRINT-0752-001, feature 59): a maintenance work order is
-- completed only by an inspected completion. A completion binds the work-order
-- version, the performer, the instant, cost with currency and finance reference,
-- the inspection, and the next-due rule, and records an independent acceptance.
--
-- Forward-only, expand. The work_order_version column is added with a default so
-- existing rows are valid; the completion table is new; existing completed rows
-- are not rewritten (the trigger only fires on a transition INTO completed).
--
-- Database guarantees (SC-004):
--   * a completion row cannot record a performer as its own acceptor (CHECK);
--   * a work order cannot move to completed without a completion row recorded
--     for its current version (trigger), so a retry or a direct status write
--     cannot create a completed state with no acceptance;
--   * completion rows are append-only (UPDATE/DELETE refused), so a correction
--     is a new row that supersedes the original and keeps its provenance.

ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS work_order_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE public.maintenance_requests
  ADD CONSTRAINT maintenance_requests_work_order_version_check
    CHECK (work_order_version >= 1);

CREATE TABLE IF NOT EXISTS public.maintenance_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  maintenance_request_id UUID NOT NULL
    REFERENCES public.maintenance_requests(id) ON DELETE RESTRICT,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  work_order_version INTEGER NOT NULL CHECK (work_order_version >= 1),
  performer_ref UUID NOT NULL,
  performed_at TIMESTAMPTZ NOT NULL,
  findings TEXT,
  cost_amount NUMERIC(18,4) NOT NULL CHECK (cost_amount >= 0),
  cost_currency CHAR(3) NOT NULL CHECK (cost_currency ~ '^[A-Z]{3}$'),
  finance_ref VARCHAR(120) NOT NULL,
  inspection_ref VARCHAR(120) NOT NULL,
  next_due_rule VARCHAR(200) NOT NULL,
  accepted_by UUID NOT NULL,
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  supersedes_completion_id UUID REFERENCES public.maintenance_completions(id),
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT maintenance_completions_independent_acceptance_check
    CHECK (accepted_by <> performer_ref),
  CONSTRAINT maintenance_completions_tenant_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS maintenance_completions_request_idx
  ON public.maintenance_completions (tenant_id, maintenance_request_id);

ALTER TABLE public.maintenance_completions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.maintenance_completions FROM anon, authenticated;

-- Client roles get no direct access; only the backend (service_role) writes.
CREATE POLICY maintenance_completions_deny_direct ON public.maintenance_completions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.maintenance_completions_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'MAINTENANCE.COMPLETION.APPEND_ONLY: maintenance_completions rows are never updated or deleted'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS maintenance_completions_no_update_delete
  ON public.maintenance_completions;
CREATE TRIGGER maintenance_completions_no_update_delete
  BEFORE UPDATE OR DELETE ON public.maintenance_completions
  FOR EACH ROW EXECUTE FUNCTION public.maintenance_completions_append_only();

CREATE OR REPLACE FUNCTION public.maintenance_requests_completed_requires_acceptance()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.maintenance_completions c
      WHERE c.maintenance_request_id = NEW.id
        AND c.tenant_id = NEW.tenant_id
        AND c.work_order_version = NEW.work_order_version
    ) THEN
      RAISE EXCEPTION 'MAINTENANCE.ACCEPTANCE.MISSING: a work order cannot be completed without an inspected completion for its current version'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS maintenance_requests_completed_requires_acceptance
  ON public.maintenance_requests;
CREATE TRIGGER maintenance_requests_completed_requires_acceptance
  BEFORE UPDATE OF status ON public.maintenance_requests
  FOR EACH ROW EXECUTE FUNCTION public.maintenance_requests_completed_requires_acceptance();
