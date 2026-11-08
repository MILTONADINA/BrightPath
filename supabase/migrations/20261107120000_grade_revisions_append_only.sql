-- BP-GRADE-CORRECT-001 / BP-GRADE-WITHDRAW-001 (OWNER-ACADEMIC-001 product-safety
-- defaults): a correction or withdrawal of a published grade is an append-only,
-- reasoned revision. It is proposed as a PENDING row that carries the prior value
-- snapshot and the requested value; an approver other than the requester decides it.
-- The grades row changes only through an APPROVED decision. Revision rows are never
-- deleted, and their content is immutable; only the one-time decision columns change.
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.grade_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NULL,
  grade_id uuid NOT NULL REFERENCES public.grades(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('CORRECT', 'WITHDRAW')),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  prior_marks_obtained numeric(6,2) NOT NULL,
  prior_max_marks integer NOT NULL,
  prior_letter_grade varchar(5) NULL,
  prior_remarks text NULL,
  new_marks_obtained numeric(6,2) NULL,
  new_max_marks integer NULL,
  new_letter_grade varchar(5) NULL,
  new_remarks text NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500),
  client_key uuid NOT NULL,
  requested_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  requested_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  decided_at timestamptz NULL,
  CONSTRAINT grade_revisions_correct_has_new_value CHECK (
    action <> 'CORRECT' OR (new_marks_obtained IS NOT NULL AND new_max_marks IS NOT NULL)
  ),
  CONSTRAINT grade_revisions_decision_shape CHECK (
    (status = 'PENDING') = (decided_by IS NULL AND decided_at IS NULL)
  ),
  CONSTRAINT grade_revisions_no_self_decision CHECK (
    decided_by IS NULL OR decided_by <> requested_by
  ),
  CONSTRAINT grade_revisions_client_key_unique UNIQUE (tenant_id, requested_by, client_key)
);

-- At most one open revision per grade: a second concurrent or stale proposal is refused.
CREATE UNIQUE INDEX IF NOT EXISTS grade_revisions_one_pending_per_grade
  ON public.grade_revisions (tenant_id, grade_id) WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS grade_revisions_grade_history_idx
  ON public.grade_revisions (tenant_id, grade_id, requested_at DESC);

CREATE INDEX IF NOT EXISTS grade_revisions_grade_id_fk_idx
  ON public.grade_revisions (grade_id);

CREATE INDEX IF NOT EXISTS grade_revisions_requested_by_fk_idx
  ON public.grade_revisions (requested_by);

CREATE INDEX IF NOT EXISTS grade_revisions_decided_by_fk_idx
  ON public.grade_revisions (decided_by);

CREATE OR REPLACE FUNCTION public.grade_revisions_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'grade_revisions rows are append-only and cannot be deleted'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.status <> 'PENDING' THEN
    RAISE EXCEPTION 'a decided grade revision is final'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF (NEW.tenant_id, NEW.organization_id, NEW.grade_id, NEW.action,
      NEW.prior_marks_obtained, NEW.prior_max_marks, NEW.prior_letter_grade, NEW.prior_remarks,
      NEW.new_marks_obtained, NEW.new_max_marks, NEW.new_letter_grade, NEW.new_remarks,
      NEW.reason, NEW.client_key, NEW.requested_by, NEW.requested_at)
     IS DISTINCT FROM
     (OLD.tenant_id, OLD.organization_id, OLD.grade_id, OLD.action,
      OLD.prior_marks_obtained, OLD.prior_max_marks, OLD.prior_letter_grade, OLD.prior_remarks,
      OLD.new_marks_obtained, OLD.new_max_marks, OLD.new_letter_grade, OLD.new_remarks,
      OLD.reason, OLD.client_key, OLD.requested_by, OLD.requested_at) THEN
    RAISE EXCEPTION 'grade revision content is immutable; only the decision may be recorded'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grade_revisions_append_only_guard ON public.grade_revisions;
CREATE TRIGGER grade_revisions_append_only_guard
  BEFORE UPDATE OR DELETE ON public.grade_revisions
  FOR EACH ROW EXECUTE FUNCTION public.grade_revisions_append_only();

ALTER TABLE public.grade_revisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS grade_revisions_deny_direct ON public.grade_revisions;
CREATE POLICY grade_revisions_deny_direct ON public.grade_revisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.grade_revisions FROM anon, authenticated;

-- A withdrawn grade is marked on the grades row itself (set only by an APPROVED
-- WITHDRAW revision). Every write path, including sync revival, is then held by
-- the trigger below: a withdrawn row cannot be restored or changed except by a
-- new revision. Live grades and ordinary soft-deleted rows (e.g. GDPR erasure)
-- are unaffected because withdrawn_at is NULL for them.
ALTER TABLE public.grades ADD COLUMN IF NOT EXISTS withdrawn_at timestamptz NULL;

CREATE OR REPLACE FUNCTION public.grades_withdrawal_lock()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.withdrawn_at IS NOT NULL AND (
       NEW.withdrawn_at IS DISTINCT FROM OLD.withdrawn_at
    OR NEW.deleted_at IS NULL
    OR NEW.marks_obtained IS DISTINCT FROM OLD.marks_obtained
    OR NEW.max_marks IS DISTINCT FROM OLD.max_marks
    OR NEW.letter_grade IS DISTINCT FROM OLD.letter_grade
    OR NEW.remarks IS DISTINCT FROM OLD.remarks
    OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
    OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
  ) THEN
    RAISE EXCEPTION 'a withdrawn grade can only return through an approved grade revision'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grades_withdrawal_lock_guard ON public.grades;
CREATE TRIGGER grades_withdrawal_lock_guard
  BEFORE UPDATE ON public.grades
  FOR EACH ROW EXECUTE FUNCTION public.grades_withdrawal_lock();

COMMIT;
