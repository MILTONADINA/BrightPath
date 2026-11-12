-- feature-16 round migration: investigation completion (US-16.2), restoration
-- remedies (FR-014) and case roles + evidence disclosure flag (FR-020/FR-021).
-- One file for the round; sections below were authored separately and are
-- order-independent except that each depends only on earlier feature-16 migrations.

-- ===== section: 16_employment_investigation_completion =====
-- BP-EMPLOYMENT-INVESTIGATE-001 / BP-EMPLOYMENT-FINDING-001 (feature-16 US-16.2, FR-009, FR-011).
--
-- employment_investigation_completions: the completed state of one investigation, kept as
-- its own append-only fact because employment_investigations rows are append-only. One
-- completion per investigation, recorded only by the assigned investigator (checked here
-- by trigger and by the service at effect time). The row snapshots how many evidence,
-- employee-response and accommodation items the closed investigation holds, so the
-- employee's permitted response stays attributable to it. Once a completion exists no
-- further item can be added to that investigation.
--
-- Nothing here holds, derives or inserts a finding: a finding stays the separate human
-- act of a finding officer (employment_findings, FR-009). Completion advances no other
-- protected state (SC-002). Opaque counts only, no evidence or allegation text (FR-023).
-- Backend-only: client roles are denied by default (service_role bypasses RLS).
BEGIN;

-- Target for a same-scope composite foreign key (tenant AND school).
ALTER TABLE public.employment_investigations
  DROP CONSTRAINT IF EXISTS employment_investigations_id_scope_key;
ALTER TABLE public.employment_investigations
  ADD CONSTRAINT employment_investigations_id_scope_key UNIQUE (id, tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.employment_investigation_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  investigation_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'completed' CHECK (status = 'completed'),
  investigator_staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  completed_by uuid NOT NULL,
  evidence_item_count integer NOT NULL CHECK (evidence_item_count >= 0),
  employee_response_count integer NOT NULL CHECK (employee_response_count >= 0),
  accommodation_count integer NOT NULL CHECK (accommodation_count >= 0),
  completed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_investigation_completions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_investigation_completions_investigation_key UNIQUE (tenant_id, investigation_id),
  CONSTRAINT employment_investigation_completions_investigation_fk
    FOREIGN KEY (investigation_id, tenant_id, organization_id)
    REFERENCES public.employment_investigations (id, tenant_id, organization_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_employment_investigation_completions_scope
  ON public.employment_investigation_completions (tenant_id, organization_id, completed_at DESC);

-- Only the investigator assigned on the investigation may be named as completer.
CREATE OR REPLACE FUNCTION public.employment_investigation_completion_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.employment_investigations i
    WHERE i.id = NEW.investigation_id
      AND i.tenant_id = NEW.tenant_id
      AND i.organization_id = NEW.organization_id
      AND i.investigator_staff_id = NEW.investigator_staff_id
  ) THEN
    RAISE EXCEPTION 'only the assigned investigator can complete an investigation'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

-- A completed investigation is closed: no further item may be appended to it.
CREATE OR REPLACE FUNCTION public.employment_evidence_closed_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.employment_investigation_completions c
    WHERE c.investigation_id = NEW.investigation_id
      AND c.tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'this investigation is completed and accepts no further items'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS employment_investigation_completions_assigned ON public.employment_investigation_completions;
CREATE TRIGGER employment_investigation_completions_assigned
  BEFORE INSERT ON public.employment_investigation_completions
  FOR EACH ROW EXECUTE FUNCTION public.employment_investigation_completion_guard();

DROP TRIGGER IF EXISTS employment_investigation_completions_append_only ON public.employment_investigation_completions;
CREATE TRIGGER employment_investigation_completions_append_only
  BEFORE UPDATE OR DELETE ON public.employment_investigation_completions
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

DROP TRIGGER IF EXISTS employment_evidence_items_closed ON public.employment_evidence_items;
CREATE TRIGGER employment_evidence_items_closed
  BEFORE INSERT ON public.employment_evidence_items
  FOR EACH ROW EXECUTE FUNCTION public.employment_evidence_closed_guard();

ALTER TABLE public.employment_investigation_completions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_investigation_completions_deny_direct ON public.employment_investigation_completions;
CREATE POLICY employment_investigation_completions_deny_direct ON public.employment_investigation_completions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);


-- ===== section: 16_employment_restoration_remedies =====
-- BP-EMPLOYMENT-RESTORE-001 (feature-16 FR-014, US-16.4).
--
-- employment_restoration_remedies: the remedies[] of one restoration, one row per remedy
-- kind. Each row is its own work item and is reconciled separately (employment, access,
-- custody, payroll). Reconciling an access remedy records that a SEPARATE, authorized
-- human grant is required; nothing here (or in the service) recreates a revoked
-- user_roles grant. Reconciling a payroll remedy records intent only; no payroll row is
-- touched. A remedy moves once, from pending to reconciled, with its identity unchanged;
-- deletes are refused, so the prior audit trail is never erased.
-- The reason is stored here only and never copied into audit or logs (FR-023).
-- Backend-only: client roles are denied by default (service_role bypasses RLS).

-- Target for a same-scope composite foreign key (tenant AND school).
ALTER TABLE public.employment_restorations
  DROP CONSTRAINT IF EXISTS employment_restorations_id_scope_key;
ALTER TABLE public.employment_restorations
  ADD CONSTRAINT employment_restorations_id_scope_key UNIQUE (id, tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.employment_restoration_remedies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  restoration_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('employment', 'access', 'custody', 'payroll')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reconciled')),
  reason text NULL CHECK (reason IS NULL OR char_length(btrim(reason)) BETWEEN 1 AND 500),
  reconcile_intent_id uuid NULL,
  reconciled_by uuid NULL,
  reconciled_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_restoration_remedies_kind_key UNIQUE (tenant_id, restoration_id, kind),
  CONSTRAINT employment_restoration_remedies_intent_key UNIQUE (tenant_id, reconcile_intent_id),
  CONSTRAINT employment_restoration_remedies_restoration_fk
    FOREIGN KEY (restoration_id, tenant_id, organization_id)
    REFERENCES public.employment_restorations (id, tenant_id, organization_id) ON DELETE RESTRICT,
  -- Pending carries no reconciliation facts; reconciled carries all of them.
  CONSTRAINT employment_restoration_remedies_reconciliation_complete CHECK (
    (status = 'pending' AND reason IS NULL AND reconcile_intent_id IS NULL
      AND reconciled_by IS NULL AND reconciled_at IS NULL)
    OR (status = 'reconciled' AND reason IS NOT NULL AND reconcile_intent_id IS NOT NULL
      AND reconciled_by IS NOT NULL AND reconciled_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_employment_restoration_remedies_scope
  ON public.employment_restoration_remedies (tenant_id, organization_id, status);

CREATE OR REPLACE FUNCTION public.employment_restoration_remedy_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'employment_restoration_remedies rows are append-only'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.status <> 'pending'
     OR NEW.status <> 'reconciled'
     OR NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.restoration_id IS DISTINCT FROM OLD.restoration_id
     OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'a restoration remedy keeps its identity and reconciles once'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS employment_restoration_remedies_guard ON public.employment_restoration_remedies;
CREATE TRIGGER employment_restoration_remedies_guard
  BEFORE UPDATE OR DELETE ON public.employment_restoration_remedies
  FOR EACH ROW EXECUTE FUNCTION public.employment_restoration_remedy_guard();

ALTER TABLE public.employment_restoration_remedies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_restoration_remedies_deny_direct ON public.employment_restoration_remedies;
CREATE POLICY employment_restoration_remedies_deny_direct ON public.employment_restoration_remedies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);


-- ===== section: 16_employment_case_roles =====
-- feature-16 FR-020 / FR-021: explicit case-level relationship model.
--
-- 1. employment_case_roles: a principal's current role in one protected complaint case
--    (investigator, finding_officer, decision_maker, appeal_reviewer). A role label such
--    as ADMIN, PRINCIPAL or HR never confers case access; only a current row here does,
--    and the backend re-reads it and re-runs the conflict check inside the transaction at
--    effect time. Rows are append-only: the single permitted change is a one-shot
--    revocation (revoked_at + revoked_by set once, nothing else changes). The assigner can
--    never be the assignee (CHECK). A principal holds at most one current role per case,
--    so investigation, finding, decision and appeal review stay with distinct actors.
-- 2. employment_evidence_items.disclosable_to_subject: the reviewer-set flag that limits
--    what the employee under investigation may read (default false: nothing disclosed).
-- tenant_id + organization_id NOT NULL, composite same-scope FK to the complaint, RLS on,
-- deny-direct for client roles (service_role only). No reason text is ever logged.

CREATE TABLE IF NOT EXISTS public.employment_case_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  complaint_id uuid NOT NULL,
  principal_id uuid NOT NULL,
  role text NOT NULL CHECK (
    role IN ('investigator', 'finding_officer', 'decision_maker', 'appeal_reviewer')
  ),
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500),
  intent_id uuid NOT NULL,
  assigned_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz NULL,
  revoked_by uuid NULL,
  CONSTRAINT employment_case_roles_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_case_roles_scope_key UNIQUE (id, tenant_id, organization_id),
  -- Separation of duties: nobody assigns a case role to themselves (FR-020).
  CONSTRAINT employment_case_roles_not_self_assigned CHECK (assigned_by <> principal_id),
  CONSTRAINT employment_case_roles_revocation_pair CHECK (
    (revoked_at IS NULL AND revoked_by IS NULL)
    OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL AND revoked_at >= created_at)
  ),
  CONSTRAINT employment_case_roles_complaint_fk FOREIGN KEY (complaint_id, tenant_id, organization_id)
    REFERENCES public.employment_complaints (id, tenant_id, organization_id) ON DELETE RESTRICT
);

-- At most one current role per (case, principal): distinct actors per state (FR-021).
CREATE UNIQUE INDEX IF NOT EXISTS uq_employment_case_roles_current_principal
  ON public.employment_case_roles (tenant_id, organization_id, complaint_id, principal_id)
  WHERE revoked_at IS NULL;

-- Case-role lookup at effect time and at read.
CREATE INDEX IF NOT EXISTS idx_employment_case_roles_lookup
  ON public.employment_case_roles (tenant_id, organization_id, principal_id, complaint_id)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_employment_case_roles_case
  ON public.employment_case_roles (tenant_id, organization_id, complaint_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.employment_case_roles_revoke_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'employment_case_roles rows are append-only'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.revoked_at IS NOT NULL
     OR NEW.revoked_at IS NULL
     OR NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.complaint_id IS DISTINCT FROM OLD.complaint_id
     OR NEW.principal_id IS DISTINCT FROM OLD.principal_id
     OR NEW.role IS DISTINCT FROM OLD.role
     OR NEW.reason IS DISTINCT FROM OLD.reason
     OR NEW.intent_id IS DISTINCT FROM OLD.intent_id
     OR NEW.assigned_by IS DISTINCT FROM OLD.assigned_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'employment_case_roles rows are append-only; only a one-shot revocation is allowed'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS employment_case_roles_append_only ON public.employment_case_roles;
CREATE TRIGGER employment_case_roles_append_only
  BEFORE UPDATE OR DELETE ON public.employment_case_roles
  FOR EACH ROW EXECUTE FUNCTION public.employment_case_roles_revoke_only();

ALTER TABLE public.employment_case_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_case_roles_deny_direct ON public.employment_case_roles;
CREATE POLICY employment_case_roles_deny_direct ON public.employment_case_roles
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Evidence disclosure flag (feature-16 Tradeoffs: "disclosable to subject" set by the
-- reviewer). Default false: an existing item is never disclosed retroactively.
ALTER TABLE public.employment_evidence_items
  ADD COLUMN IF NOT EXISTS disclosable_to_subject boolean NOT NULL DEFAULT false;

-- Keyset read of one investigation's items, scoped by tenant and school.
CREATE INDEX IF NOT EXISTS idx_employment_evidence_items_keyset
  ON public.employment_evidence_items (tenant_id, organization_id, investigation_id, created_at DESC, id DESC);

COMMIT;
