-- BP-PAYROLL provider evidence (FR-008, FR-017, FR-018, FR-021). One row is the
-- sandbox provider adapter's verified record of one provider statement for one
-- payroll instruction. It is durable so that evidence survives restart, and it is
-- append-only: a row is never updated or deleted. Reconciliation may cite a row
-- only by its evidence id within the same tenant, school and run.
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.payroll_provider_evidence (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id uuid NOT NULL,
  run_id uuid NOT NULL,
  evidence_id text NOT NULL CHECK (char_length(btrim(evidence_id)) BETWEEN 1 AND 128),
  instruction_id text NOT NULL CHECK (char_length(btrim(instruction_id)) BETWEEN 1 AND 256),
  employee_id text NOT NULL CHECK (char_length(btrim(employee_id)) BETWEEN 1 AND 256),
  kind text NOT NULL CHECK (kind IN ('SETTLEMENT', 'RETURN')),
  amount numeric(20, 4) NOT NULL CHECK (amount >= 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  environment text NOT NULL CHECK (environment IN ('SANDBOX', 'LIVE')),
  evidence_ref text NOT NULL CHECK (char_length(btrim(evidence_ref)) BETWEEN 1 AND 128),
  statement_batch_id text NOT NULL,
  authenticated boolean NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, school_id, run_id, evidence_id)
);

CREATE INDEX IF NOT EXISTS payroll_provider_evidence_instruction_idx
  ON public.payroll_provider_evidence (tenant_id, school_id, run_id, instruction_id);

CREATE OR REPLACE FUNCTION public.payroll_provider_evidence_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'payroll_provider_evidence rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS payroll_provider_evidence_append_only_guard ON public.payroll_provider_evidence;
CREATE TRIGGER payroll_provider_evidence_append_only_guard
  BEFORE UPDATE OR DELETE ON public.payroll_provider_evidence
  FOR EACH ROW EXECUTE FUNCTION public.payroll_provider_evidence_append_only();

ALTER TABLE public.payroll_provider_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payroll_provider_evidence_deny_direct ON public.payroll_provider_evidence;
CREATE POLICY payroll_provider_evidence_deny_direct ON public.payroll_provider_evidence
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.payroll_provider_evidence FROM anon, authenticated;

COMMIT;
