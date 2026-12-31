-- Feature 06 FR-014 (CTO decision 2026-12-23 under the owner's delegation,
-- owner-decisions record O81): Boarding sees only diet limits that a guardian
-- declares. This table is their only store. Nothing is copied from
-- medical_records or any other clinical record, and no existing row is moved,
-- rewritten or backfilled.
--
-- Expand-only, new table. Tenant-scoped: tenant_id plus the leaf
-- organization_id, pinned to the learner's school by a composite foreign key.
-- RLS enabled, deny-all for client roles. The backend (service_role, which
-- bypasses RLS) is the only reader and writer and predicates tenant and school
-- explicitly. Withdrawal sets withdrawn_at, withdrawn_by and withdraw_intent_id; rows are never
-- deleted by the application. guardian_id deliberately has no foreign key:
-- removing a guardian record must not silently lift a learner's diet limit.

-- Restore path: additive. Every object in this file is new and nothing that existed before it is
--   altered. Reversal is a new migration that removes the table boarding_diet_limits. Rows written
--   to this table since apply are lost by the removal, so export them first: they are the only
--   record of what guardians declared.
BEGIN;

CREATE TABLE IF NOT EXISTS public.boarding_diet_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  student_id UUID NOT NULL,
  guardian_id UUID NOT NULL,
  declared_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  diet_limit VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  withdrawn_at TIMESTAMPTZ,
  withdrawn_by UUID,
  withdraw_intent_id UUID,
  CONSTRAINT boarding_diet_limits_student_fkey
    FOREIGN KEY (tenant_id, organization_id, student_id)
    REFERENCES public.students (tenant_id, organization_id, id)
    ON DELETE CASCADE,
  CONSTRAINT boarding_diet_limits_text_check
    CHECK (btrim(diet_limit) <> ''),
  CONSTRAINT boarding_diet_limits_withdrawal_check
    CHECK (
      (withdrawn_at IS NULL) = (withdrawn_by IS NULL)
      AND (withdrawn_at IS NULL) = (withdraw_intent_id IS NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS boarding_diet_limits_intent_key
  ON public.boarding_diet_limits (tenant_id, declared_by, intent_id);

CREATE UNIQUE INDEX IF NOT EXISTS boarding_diet_limits_withdraw_intent_key
  ON public.boarding_diet_limits (tenant_id, withdrawn_by, withdraw_intent_id);

CREATE UNIQUE INDEX IF NOT EXISTS boarding_diet_limits_current_key
  ON public.boarding_diet_limits (tenant_id, organization_id, student_id, guardian_id, lower(diet_limit))
  WHERE withdrawn_at IS NULL;

CREATE INDEX IF NOT EXISTS boarding_diet_limits_learner_idx
  ON public.boarding_diet_limits (tenant_id, organization_id, student_id, created_at, id);

ALTER TABLE public.boarding_diet_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_diet_limits_deny_direct ON public.boarding_diet_limits;
CREATE POLICY boarding_diet_limits_deny_direct ON public.boarding_diet_limits
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.boarding_diet_limits FROM anon, authenticated;

COMMIT;
