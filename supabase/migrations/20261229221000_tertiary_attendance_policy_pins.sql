-- A1-A4: institution-authored immutable attendance policies and exact session pins.
-- Additive only: no existing row is mapped, imported or re-evaluated. No admission.
-- Recovery: forward corrective migration; retain policy and pin history.
BEGIN;
ALTER TABLE public.tertiary_policy_versions
  DROP CONSTRAINT tertiary_policy_versions_policy_kind_check,
  ADD CONSTRAINT tertiary_policy_versions_policy_kind_check CHECK (policy_kind IN (
    'qualification','programme','grading','award','fee','accommodation','examination',
    'waitlist','standing','deferral','clearance','admission_number_format','alumni_invitation',
    'attendance_session','attendance_unit','attendance_qr','attendance_remark','attendance_capture'));
CREATE UNIQUE INDEX attendance_policy_exact_key
  ON public.tertiary_policy_versions(tenant_id,organization_id,id,policy_kind,version_no);

CREATE FUNCTION public.attendance_policy_immutable_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF OLD.policy_kind IN ('attendance_session','attendance_unit','attendance_qr','attendance_remark','attendance_capture') THEN
    IF TG_OP = 'UPDATE' THEN
      IF OLD.status = 'published' AND NEW.status = 'superseded'
        AND (to_jsonb(NEW) - 'status') = (to_jsonb(OLD) - 'status') THEN
        RETURN NEW;
      END IF;
    END IF;
    RAISE EXCEPTION 'attendance policy is immutable' USING ERRCODE = 'restrict_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.policy_kind IN ('attendance_session','attendance_unit','attendance_qr','attendance_remark','attendance_capture') THEN
    RAISE EXCEPTION 'attendance policy is immutable' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER attendance_policy_immutable BEFORE UPDATE OR DELETE ON public.tertiary_policy_versions
FOR EACH ROW EXECUTE FUNCTION public.attendance_policy_immutable_guard();

CREATE TABLE public.attendance_policy_publications (
  policy_id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('attendance_session','attendance_unit','attendance_qr','attendance_remark','attendance_capture')),
  version integer NOT NULL CHECK (version > 0),
  actor_id uuid NOT NULL,
  subject_id uuid NOT NULL CHECK (subject_id <> actor_id),
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz CHECK (effective_to > effective_from),
  evidence jsonb NOT NULL CHECK (jsonb_typeof(evidence) = 'object' AND evidence ? 'provenance'
    AND jsonb_typeof(evidence->'provenance') = 'string' AND length(btrim(evidence->>'provenance')) > 0),
  intent_id text NOT NULL CHECK (length(btrim(intent_id)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id,organization_id,policy_id,family,version),
  UNIQUE (tenant_id,organization_id,intent_id),
  FOREIGN KEY (tenant_id,organization_id,policy_id,family,version)
    REFERENCES public.tertiary_policy_versions(tenant_id,organization_id,id,policy_kind,version_no) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,organization_id) REFERENCES public.schools(tenant_id,organization_id) ON DELETE RESTRICT
);
ALTER TABLE public.attendance_policy_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_policy_publications FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.attendance_policy_publications TO service_role;
CREATE TRIGGER attendance_policy_publications_immutable BEFORE UPDATE OR DELETE ON public.attendance_policy_publications
FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();
CREATE TRIGGER attendance_policy_publications_no_truncate BEFORE TRUNCATE ON public.attendance_policy_publications
FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE public.course_session_policy_pins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  session_id uuid NOT NULL,
  family text NOT NULL,
  policy_id uuid NOT NULL,
  policy_version integer NOT NULL CHECK (policy_version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id,organization_id,session_id,family),
  FOREIGN KEY (tenant_id,organization_id,session_id)
    REFERENCES public.course_sessions(tenant_id,organization_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,organization_id,policy_id,family,policy_version)
    REFERENCES public.attendance_policy_publications(tenant_id,organization_id,policy_id,family,version) ON DELETE RESTRICT
);
ALTER TABLE public.course_session_policy_pins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_session_policy_pins FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.course_session_policy_pins TO service_role;
CREATE TRIGGER course_session_policy_pins_immutable BEFORE UPDATE OR DELETE ON public.course_session_policy_pins
FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();
CREATE TRIGGER course_session_policy_pins_no_truncate BEFORE TRUNCATE ON public.course_session_policy_pins
FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();
COMMIT;
