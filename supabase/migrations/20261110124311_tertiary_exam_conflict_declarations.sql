-- FR-017 / FR-022 reviewer conflict (BP-BLUEPRINT-0573-001): a reviewer's own
-- "clear" attestation is not evidence. Conflicts are recorded as append-only
-- declarations scoped to tenant and school, bound to the exact registration, and
-- checked at decision time. A row is never updated or deleted. The declaration
-- is the only source; fuller relationship graphs are a recorded spec gap.
BEGIN;

CREATE TABLE IF NOT EXISTS public.university_exam_conflict_declarations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL REFERENCES public.organizations (id),
  registration_id uuid NOT NULL,
  declared_user_id text NOT NULL,
  conflict_kind text NOT NULL,
  reason text NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_conflict_declarations_registration_fk
    FOREIGN KEY (registration_id, tenant_id)
    REFERENCES public.university_exam_registrations (id, tenant_id),
  CONSTRAINT university_exam_conflict_declarations_kind_known
    CHECK (conflict_kind IN ('candidate', 'supervisor', 'examiner', 'other')),
  CONSTRAINT university_exam_conflict_declarations_reason_bounded
    CHECK (char_length(reason) BETWEEN 1 AND 500)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_conflict_declarations_intent_key
  ON public.university_exam_conflict_declarations (tenant_id, intent_id);
CREATE INDEX IF NOT EXISTS university_exam_conflict_declarations_lookup_idx
  ON public.university_exam_conflict_declarations (tenant_id, registration_id, declared_user_id);

CREATE OR REPLACE FUNCTION public.university_exam_conflict_declarations_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'university_exam_conflict_declarations is append-only'
    USING ERRCODE = 'restrict_violation';
END;
$$;

DROP TRIGGER IF EXISTS university_exam_conflict_declarations_no_change
  ON public.university_exam_conflict_declarations;
CREATE TRIGGER university_exam_conflict_declarations_no_change
  BEFORE UPDATE OR DELETE ON public.university_exam_conflict_declarations
  FOR EACH ROW EXECUTE FUNCTION public.university_exam_conflict_declarations_append_only();

ALTER TABLE public.university_exam_conflict_declarations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_conflict_declarations_deny_direct ON public.university_exam_conflict_declarations;
CREATE POLICY university_exam_conflict_declarations_deny_direct ON public.university_exam_conflict_declarations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
