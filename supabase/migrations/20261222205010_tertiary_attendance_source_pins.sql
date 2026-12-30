-- Exact, explicit source linkage. No legacy offering or period is inferred/imported.
-- Forward recovery: additive correction via a successor pin; no destructive backfill.
BEGIN;
CREATE TABLE public.course_attendance_source_pins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  offering_id uuid NOT NULL,
  period_id uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  timetable_period_id uuid NOT NULL,
  calendar_version_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  intent_id text NOT NULL CHECK (length(btrim(intent_id)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id,organization_id,offering_id,period_id,version),
  UNIQUE (tenant_id,organization_id,intent_id),
  FOREIGN KEY (tenant_id,organization_id,offering_id)
    REFERENCES public.course_offerings(tenant_id,organization_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,organization_id,period_id)
    REFERENCES public.tertiary_academic_period_versions(tenant_id,organization_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,organization_id,timetable_period_id)
    REFERENCES public.timetable_publication_pointer(tenant_id,organization_id,period_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,organization_id,calendar_version_id)
    REFERENCES public.academic_calendar_versions(tenant_id,organization_id,id) ON DELETE RESTRICT
);
ALTER TABLE public.course_attendance_source_pins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_attendance_source_pins FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.course_attendance_source_pins TO service_role;
CREATE TRIGGER course_attendance_source_pins_immutable BEFORE UPDATE OR DELETE ON public.course_attendance_source_pins
FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();
CREATE TRIGGER course_attendance_source_pins_no_truncate BEFORE TRUNCATE ON public.course_attendance_source_pins
FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();
COMMIT;
