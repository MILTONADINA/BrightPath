-- BP-ATTENDANCE-CORRECT-001 (FR-010; feature 31, "Correcting a mark on a submitted register").
-- Additive only: two new tables and one guard. No existing row is changed.
--
-- attendance_entry_corrections: version 1 of a mark is its attendance_entries row;
-- corrections are versions 2..n, appended, never updated, deleted or truncated.
-- While a mark has a correction its stored status cannot be rewritten, so version 1
-- stays what the earlier versions superseded.
-- attendance_register_reopenings: each reasoned return of an approved register to
-- submitted, append-only.
--
-- Restore path: forward recovery. Both tables are history and are retained. Before
-- any correction exists, an owner-reviewed additive migration may drop the two
-- tables and the guard with no fact lost.
BEGIN;

CREATE TABLE IF NOT EXISTS public.attendance_entry_corrections (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL,
  attendance_record_id  uuid NOT NULL REFERENCES public.attendance_records(id) ON DELETE RESTRICT,
  attendance_entry_id   uuid NOT NULL REFERENCES public.attendance_entries(id) ON DELETE RESTRICT,
  student_id            uuid NOT NULL,
  intent_id             uuid NOT NULL,
  version_no            integer NOT NULL CHECK (version_no >= 2),
  status                text NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused', 'half_day')),
  previous_status       text NOT NULL,
  reason                text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  corrected_by          uuid NOT NULL,
  corrected_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_entry_corrections_intent_key UNIQUE (tenant_id, intent_id),
  -- One version per number per mark: a concurrent correction loses here, not later.
  CONSTRAINT attendance_entry_corrections_version_key UNIQUE (attendance_entry_id, version_no)
);

CREATE INDEX IF NOT EXISTS attendance_entry_corrections_register_idx
  ON public.attendance_entry_corrections (tenant_id, organization_id, attendance_record_id);

CREATE TABLE IF NOT EXISTS public.attendance_register_reopenings (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL,
  attendance_record_id  uuid NOT NULL REFERENCES public.attendance_records(id) ON DELETE RESTRICT,
  intent_id             uuid NOT NULL,
  reason                text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  reopened_by           uuid NOT NULL,
  reopened_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_register_reopenings_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS attendance_register_reopenings_register_idx
  ON public.attendance_register_reopenings (tenant_id, organization_id, attendance_record_id);

ALTER TABLE public.attendance_entry_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_register_reopenings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS attendance_entry_corrections_deny_direct ON public.attendance_entry_corrections;
CREATE POLICY attendance_entry_corrections_deny_direct ON public.attendance_entry_corrections
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS attendance_register_reopenings_deny_direct ON public.attendance_register_reopenings;
CREATE POLICY attendance_register_reopenings_deny_direct ON public.attendance_register_reopenings
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS attendance_entry_corrections_no_update ON public.attendance_entry_corrections;
CREATE TRIGGER attendance_entry_corrections_no_update
  BEFORE UPDATE ON public.attendance_entry_corrections
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();

DROP TRIGGER IF EXISTS attendance_entry_corrections_no_delete ON public.attendance_entry_corrections;
CREATE TRIGGER attendance_entry_corrections_no_delete
  BEFORE DELETE ON public.attendance_entry_corrections
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();

DROP TRIGGER IF EXISTS attendance_entry_corrections_no_truncate ON public.attendance_entry_corrections;
CREATE TRIGGER attendance_entry_corrections_no_truncate
  BEFORE TRUNCATE ON public.attendance_entry_corrections
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_attendance_append_only_guard();

DROP TRIGGER IF EXISTS attendance_register_reopenings_no_update ON public.attendance_register_reopenings;
CREATE TRIGGER attendance_register_reopenings_no_update
  BEFORE UPDATE ON public.attendance_register_reopenings
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();

DROP TRIGGER IF EXISTS attendance_register_reopenings_no_delete ON public.attendance_register_reopenings;
CREATE TRIGGER attendance_register_reopenings_no_delete
  BEFORE DELETE ON public.attendance_register_reopenings
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();

DROP TRIGGER IF EXISTS attendance_register_reopenings_no_truncate ON public.attendance_register_reopenings;
CREATE TRIGGER attendance_register_reopenings_no_truncate
  BEFORE TRUNCATE ON public.attendance_register_reopenings
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_attendance_append_only_guard();

-- SECURITY DEFINER so the lookup sees the corrections whoever writes the entry:
-- under the deny policy above, a client role would otherwise read none.
CREATE OR REPLACE FUNCTION public.bp_attendance_corrected_mark_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.attendance_entry_corrections AS c
     WHERE c.attendance_entry_id = OLD.id
  ) THEN
    RAISE EXCEPTION 'attendance.corrected_mark_immutable'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bp_attendance_corrected_mark_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS attendance_entries_corrected_mark_immutable ON public.attendance_entries;
CREATE TRIGGER attendance_entries_corrected_mark_immutable
  BEFORE UPDATE OF status, student_id, attendance_record_id ON public.attendance_entries
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status
     OR OLD.student_id IS DISTINCT FROM NEW.student_id
     OR OLD.attendance_record_id IS DISTINCT FROM NEW.attendance_record_id)
  EXECUTE FUNCTION public.bp_attendance_corrected_mark_guard();

COMMIT;
