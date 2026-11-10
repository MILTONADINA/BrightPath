-- BP-ATTENDANCE-COMMIT-001 and BP-ATTENDANCE-CORRECT-001 (FR-011, FR-012; PR #550
-- finding 2). A committed mark or an appended correction must carry a status its
-- bound policy version enables. The application checks this before it writes; these
-- guards repeat the rule in the database so a direct write cannot record a status the
-- school disabled. The policy statuses are read from the version the row records, never
-- from whichever version is currently published.
--
-- Migration 20261110083001 and 20261110124000 are not edited; the guards are new triggers.
BEGIN;

CREATE OR REPLACE FUNCTION public.attendance_policy_status_enabled(
  p_tenant_id uuid,
  p_organization_id uuid,
  p_policy_version_id uuid,
  p_status text
)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.attendance_policy_versions v
      CROSS JOIN LATERAL jsonb_array_elements_text(
        CASE
          WHEN jsonb_typeof(v.configuration -> 'statuses') = 'array'
            THEN v.configuration -> 'statuses'
          ELSE '[]'::jsonb
        END
      ) AS enabled(value)
     WHERE v.tenant_id = p_tenant_id
       AND v.organization_id = p_organization_id
       AND v.id = p_policy_version_id
       AND enabled.value = p_status
  );
$$;

-- A committed mark: the commit's bound policy must enable its status.
CREATE OR REPLACE FUNCTION public.attendance_commit_mark_status_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_policy uuid;
BEGIN
  SELECT c.policy_version_id INTO v_policy
    FROM public.attendance_commits c
   WHERE c.id = NEW.commit_id
     AND c.tenant_id = NEW.tenant_id
     AND c.organization_id = NEW.organization_id;
  IF NOT FOUND OR NOT public.attendance_policy_status_enabled(
    NEW.tenant_id, NEW.organization_id, v_policy, NEW.status
  ) THEN
    RAISE EXCEPTION 'attendance.status_not_enabled' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS attendance_commit_marks_status_guard ON public.attendance_commit_marks;
CREATE TRIGGER attendance_commit_marks_status_guard
  BEFORE INSERT ON public.attendance_commit_marks
  FOR EACH ROW EXECUTE FUNCTION public.attendance_commit_mark_status_guard();

-- A correction: the policy version the correction records must enable its status.
CREATE OR REPLACE FUNCTION public.attendance_correction_status_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT public.attendance_policy_status_enabled(
    NEW.tenant_id, NEW.organization_id, NEW.policy_version_id, NEW.status
  ) THEN
    RAISE EXCEPTION 'attendance.status_not_enabled' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS attendance_corrections_status_guard ON public.attendance_corrections;
CREATE TRIGGER attendance_corrections_status_guard
  BEFORE INSERT ON public.attendance_corrections
  FOR EACH ROW EXECUTE FUNCTION public.attendance_correction_status_guard();

COMMIT;
