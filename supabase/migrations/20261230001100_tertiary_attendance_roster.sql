-- FR-002/FR-006: per-session-kind registrations, exemptions and accommodations as an
-- immutable, versioned roster snapshot. Additive only: nothing is imported or inferred.
-- Recovery: forward corrective migration; a wrong roster is superseded by the next version.
BEGIN;
CREATE TABLE public.course_session_roster_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  session_id uuid NOT NULL,
  roster_version integer NOT NULL CHECK (roster_version > 0),
  learner_id uuid NOT NULL,
  unit_key text NOT NULL CHECK (length(btrim(unit_key)) > 0),
  registered_kinds text[] NOT NULL,
  exempt_item_ids text[] NOT NULL DEFAULT '{}',
  accommodated_item_ids text[] NOT NULL DEFAULT '{}',
  added_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, session_id, roster_version, learner_id),
  FOREIGN KEY (tenant_id, organization_id, session_id)
    REFERENCES public.course_sessions(tenant_id, organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students(tenant_id, organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.course_session_roster_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_session_roster_entries FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.course_session_roster_entries TO service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.course_session_roster_entries FROM service_role;
CREATE POLICY course_session_roster_entries_deny_direct ON public.course_session_roster_entries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER course_session_roster_entries_seal BEFORE UPDATE OR DELETE ON public.course_session_roster_entries
  FOR EACH ROW EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER course_session_roster_entries_truncate_seal BEFORE TRUNCATE ON public.course_session_roster_entries
  FOR EACH STATEMENT EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();

-- The session's roster version is the newest snapshot, whichever writer added it.
CREATE FUNCTION public.tertiary_attendance_roster_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  UPDATE public.course_sessions SET roster_version = NEW.roster_version
    WHERE tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id
      AND id = NEW.session_id AND roster_version < NEW.roster_version;
  RETURN NEW;
END;
$$;
CREATE TRIGGER course_session_roster_version AFTER INSERT ON public.course_session_roster_entries
  FOR EACH ROW EXECUTE FUNCTION public.tertiary_attendance_roster_version();
REVOKE ALL ON FUNCTION public.tertiary_attendance_roster_version() FROM PUBLIC, anon, authenticated;

-- The pin tables of 20261230000900 and 20261230001000 rely on row security with no
-- policy; state the default-deny client boundary explicitly (additive).
CREATE POLICY attendance_policy_publications_deny_direct ON public.attendance_policy_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY course_session_policy_pins_deny_direct ON public.course_session_policy_pins
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY course_attendance_source_pins_deny_direct ON public.course_attendance_source_pins
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
COMMIT;
