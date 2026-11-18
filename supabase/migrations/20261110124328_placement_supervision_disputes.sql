-- FR-009 (feature-92-tvet-placement): supervisor of record and disputed-entry hold.
--
-- * placement_supervisor_assignments: the plan's supervisor of record, versioned
--   by validity window. A staff assignment names a login (staff_user_id); an
--   external contact is a recorded name only and has no login in release 1
--   (OWNER-IDENTITY-001-EXTERNAL-CREDENTIALS), so it can never attest. One
--   current (valid_to IS NULL) assignment per placement. Replacing a supervisor
--   closes the old row (valid_to is the only column that may change, once) and
--   appends the new one; prior attestations are never touched.
-- * placement_log_disputes / placement_log_dispute_resolutions: a dispute on an
--   exact log entry version holds it from attestation until a human resolution
--   is appended. No time-based path writes either table.

BEGIN;

CREATE TABLE IF NOT EXISTS public.placement_supervisor_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  placement_id uuid NOT NULL REFERENCES public.industry_attachments(id) ON DELETE RESTRICT,
  kind varchar(16) NOT NULL CHECK (kind IN ('staff', 'external_contact')),
  staff_user_id uuid NULL,
  external_contact_name varchar(255) NULL,
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_to timestamptz NULL,
  assigned_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 1000),
  replaces_id uuid NULL REFERENCES public.placement_supervisor_assignments(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_supervisor_assignments_kind_shape CHECK (
    (kind = 'staff' AND staff_user_id IS NOT NULL AND external_contact_name IS NULL)
    OR (kind = 'external_contact' AND staff_user_id IS NULL AND external_contact_name IS NOT NULL)
  ),
  CONSTRAINT placement_supervisor_assignments_window_check CHECK (valid_to IS NULL OR valid_to >= valid_from),
  CONSTRAINT placement_supervisor_assignments_intent_key UNIQUE (tenant_id, placement_id, intent_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS placement_supervisor_assignments_current_key
  ON public.placement_supervisor_assignments (tenant_id, placement_id)
  WHERE valid_to IS NULL;

CREATE INDEX IF NOT EXISTS placement_supervisor_assignments_staff_idx
  ON public.placement_supervisor_assignments (tenant_id, staff_user_id)
  WHERE staff_user_id IS NOT NULL;

ALTER TABLE public.placement_supervisor_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_supervisor_assignments_select_tenant" ON public.placement_supervisor_assignments;
CREATE POLICY "placement_supervisor_assignments_select_tenant" ON public.placement_supervisor_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_supervisor_assignments_insert_tenant" ON public.placement_supervisor_assignments;
CREATE POLICY "placement_supervisor_assignments_insert_tenant" ON public.placement_supervisor_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE OR REPLACE FUNCTION public.placement_supervisor_assignments_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'placement_supervisor_assignments rows are never deleted'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.valid_to IS NOT NULL
    OR NEW.valid_to IS NULL
    OR (NEW.id, NEW.tenant_id, NEW.organization_id, NEW.placement_id, NEW.kind,
        NEW.staff_user_id, NEW.external_contact_name, NEW.valid_from,
        NEW.assigned_by, NEW.intent_id, NEW.reason, NEW.replaces_id, NEW.created_at)
       IS DISTINCT FROM
       (OLD.id, OLD.tenant_id, OLD.organization_id, OLD.placement_id, OLD.kind,
        OLD.staff_user_id, OLD.external_contact_name, OLD.valid_from,
        OLD.assigned_by, OLD.intent_id, OLD.reason, OLD.replaces_id, OLD.created_at)
  THEN
    RAISE EXCEPTION 'placement_supervisor_assignments only allows closing the current row once'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS placement_supervisor_assignments_guard ON public.placement_supervisor_assignments;
CREATE TRIGGER placement_supervisor_assignments_guard
  BEFORE UPDATE OR DELETE ON public.placement_supervisor_assignments
  FOR EACH ROW EXECUTE FUNCTION public.placement_supervisor_assignments_guard();

CREATE TABLE IF NOT EXISTS public.placement_log_disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  logbook_id uuid NOT NULL REFERENCES public.attachment_logbooks(id) ON DELETE RESTRICT,
  entry_version integer NOT NULL CHECK (entry_version >= 1),
  raised_by uuid NOT NULL,
  raised_as varchar(16) NOT NULL CHECK (raised_as IN ('learner', 'supervisor')),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 1000),
  intent_id varchar(128) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_log_disputes_intent_key UNIQUE (tenant_id, logbook_id, intent_id)
);

CREATE INDEX IF NOT EXISTS placement_log_disputes_entry_idx
  ON public.placement_log_disputes (tenant_id, logbook_id, entry_version);

ALTER TABLE public.placement_log_disputes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_log_disputes_select_tenant" ON public.placement_log_disputes;
CREATE POLICY "placement_log_disputes_select_tenant" ON public.placement_log_disputes
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_log_disputes_insert_tenant" ON public.placement_log_disputes;
CREATE POLICY "placement_log_disputes_insert_tenant" ON public.placement_log_disputes
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.placement_log_dispute_resolutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  dispute_id uuid NOT NULL REFERENCES public.placement_log_disputes(id) ON DELETE RESTRICT,
  outcome varchar(16) NOT NULL CHECK (outcome IN ('upheld', 'dismissed')),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 1000),
  resolved_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_log_dispute_resolutions_dispute_key UNIQUE (tenant_id, dispute_id),
  CONSTRAINT placement_log_dispute_resolutions_intent_key UNIQUE (tenant_id, dispute_id, intent_id)
);

ALTER TABLE public.placement_log_dispute_resolutions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_log_dispute_resolutions_select_tenant" ON public.placement_log_dispute_resolutions;
CREATE POLICY "placement_log_dispute_resolutions_select_tenant" ON public.placement_log_dispute_resolutions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_log_dispute_resolutions_insert_tenant" ON public.placement_log_dispute_resolutions;
CREATE POLICY "placement_log_dispute_resolutions_insert_tenant" ON public.placement_log_dispute_resolutions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE OR REPLACE FUNCTION public.placement_dispute_rows_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS placement_log_disputes_append_only ON public.placement_log_disputes;
CREATE TRIGGER placement_log_disputes_append_only
  BEFORE UPDATE OR DELETE ON public.placement_log_disputes
  FOR EACH ROW EXECUTE FUNCTION public.placement_dispute_rows_append_only();

DROP TRIGGER IF EXISTS placement_log_dispute_resolutions_append_only ON public.placement_log_dispute_resolutions;
CREATE TRIGGER placement_log_dispute_resolutions_append_only
  BEFORE UPDATE OR DELETE ON public.placement_log_dispute_resolutions
  FOR EACH ROW EXECUTE FUNCTION public.placement_dispute_rows_append_only();

COMMIT;
