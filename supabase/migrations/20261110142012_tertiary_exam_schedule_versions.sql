-- FR-012 / US-87.6 (BP-BLUEPRINT-0568-001): an examination schedule is
-- published as one immutable, numbered version. The version row, its member
-- slots and the per-recipient notification outbox rows are written in the same
-- transaction as the slot publication, so a rollback leaves no visible version
-- and no dispatchable notification. Notification rows start 'pending'; a
-- notification row is never proof of publication or receipt.

CREATE TABLE IF NOT EXISTS public.university_exam_schedule_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  version_number integer NOT NULL,
  intent_id uuid NOT NULL,
  slot_count integer NOT NULL,
  published_by text NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_schedule_versions_number_positive
    CHECK (version_number >= 1),
  CONSTRAINT university_exam_schedule_versions_slot_count_bounded
    CHECK (slot_count BETWEEN 1 AND 100)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_schedule_versions_number_key
  ON public.university_exam_schedule_versions (tenant_id, version_number);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_schedule_versions_intent_key
  ON public.university_exam_schedule_versions (tenant_id, intent_id);

CREATE TABLE IF NOT EXISTS public.university_exam_schedule_version_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  schedule_version_id uuid NOT NULL
    REFERENCES public.university_exam_schedule_versions (id),
  timetable_id uuid NOT NULL,
  exam_venue_id uuid,
  start_instant timestamptz NOT NULL,
  end_instant timestamptz NOT NULL,
  CONSTRAINT university_exam_schedule_version_slots_interval_order
    CHECK (end_instant > start_instant)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_schedule_version_slots_member_key
  ON public.university_exam_schedule_version_slots (schedule_version_id, timetable_id);

CREATE TABLE IF NOT EXISTS public.university_exam_publication_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  schedule_version_id uuid NOT NULL
    REFERENCES public.university_exam_schedule_versions (id),
  recipient_staff_id uuid NOT NULL,
  dispatch_status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_publication_notifications_status_known
    CHECK (dispatch_status IN ('pending', 'dispatched', 'indeterminate'))
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_publication_notifications_recipient_key
  ON public.university_exam_publication_notifications (schedule_version_id, recipient_staff_id);

-- Published versions are immutable: a correction is a new, higher version.
CREATE OR REPLACE FUNCTION public.university_exam_schedule_version_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'university exam schedule versions are append-only';
END;
$$;

DROP TRIGGER IF EXISTS university_exam_schedule_versions_append_only
  ON public.university_exam_schedule_versions;
CREATE TRIGGER university_exam_schedule_versions_append_only
  BEFORE UPDATE OR DELETE ON public.university_exam_schedule_versions
  FOR EACH ROW EXECUTE FUNCTION public.university_exam_schedule_version_immutable();

DROP TRIGGER IF EXISTS university_exam_schedule_version_slots_append_only
  ON public.university_exam_schedule_version_slots;
CREATE TRIGGER university_exam_schedule_version_slots_append_only
  BEFORE UPDATE OR DELETE ON public.university_exam_schedule_version_slots
  FOR EACH ROW EXECUTE FUNCTION public.university_exam_schedule_version_immutable();

ALTER TABLE public.university_exam_schedule_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.university_exam_schedule_version_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.university_exam_publication_notifications ENABLE ROW LEVEL SECURITY;

-- Client roles have no direct access; NestJS (service_role) is the only path.
CREATE POLICY university_exam_schedule_versions_deny_direct
  ON public.university_exam_schedule_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY university_exam_schedule_version_slots_deny_direct
  ON public.university_exam_schedule_version_slots
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY university_exam_publication_notifications_deny_direct
  ON public.university_exam_publication_notifications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
