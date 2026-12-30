-- Derived academic rows (BM-085, PROVISIONAL until the owner confirms).
--
-- The old terms, subjects and grade_levels rows that attendance, grades and the
-- roster read are written from what a granted administrator publishes, in the
-- publishing transaction. A derived row names its source; a row with no source
-- was typed and is never overwritten or adopted.
--
-- Forward recovery: additive. To undo, stop writing the derived rows (deploy the
-- previous application), then in a new migration drop the three write guards and
-- their function, the source columns and the index. Restore NOT NULL on grade_levels.education_level only after
-- giving every NULL row a value; derived rows are the only NULL ones.

ALTER TABLE public.terms
  ADD COLUMN source_calendar_organization_id uuid;
COMMENT ON COLUMN public.terms.source_calendar_organization_id IS
  'School whose published calendar version wrote this term; NULL for a typed term.';

ALTER TABLE public.subjects
  ADD COLUMN source_subject_key uuid,
  ADD COLUMN source_organization_id uuid;
COMMENT ON COLUMN public.subjects.source_subject_key IS
  'Stable identity of the published subject that wrote this row; NULL for a typed subject.';
COMMENT ON COLUMN public.subjects.source_organization_id IS
  'School whose published subject version wrote this row; NULL for a typed subject.';

CREATE UNIQUE INDEX subjects_source_subject_key
  ON public.subjects (tenant_id, source_subject_key)
  WHERE source_subject_key IS NOT NULL;

ALTER TABLE public.grade_levels
  ADD COLUMN source_record varchar(40)
    CONSTRAINT grade_levels_source_record_check
    CHECK (source_record = 'academic_level_structure');
COMMENT ON COLUMN public.grade_levels.source_record IS
  'Kind of published record that wrote this row; NULL for a typed grade level.';

-- What a publish did about `terms`, recorded with its claim so that a retry
-- answers the same. NULL for a version published before this column.
ALTER TABLE public.academic_calendar_versions
  ADD COLUMN legacy_terms_written boolean;

-- A level structure states no education level; a derived row says so.
ALTER TABLE public.grade_levels
  ALTER COLUMN education_level DROP NOT NULL;

-- A derived row changes only by publishing. The guard is here, under every
-- writer (label routes, backup restore, a cascade, SQL run by hand), so that no
-- path has to remember it. The derivation opens it for its own transaction with
-- `brightpath.derived_row_writer`. A delete passes only when the school or
-- tenant that held the row is itself gone.
CREATE FUNCTION public.refuse_derived_academic_row_write()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = ''
AS $$
DECLARE
  held jsonb := to_jsonb(OLD);
BEGIN
  IF held ->> TG_ARGV[0] IS NOT NULL
     AND current_setting('brightpath.derived_row_writer', true) IS DISTINCT FROM 'on'
  THEN
    IF TG_OP = 'UPDATE' THEN
      IF to_jsonb(NEW) - 'updated_at' <> held - 'updated_at' THEN
        RAISE EXCEPTION 'academic.derived_row_guard' USING ERRCODE = '23514';
      END IF;
    ELSIF EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id)
      AND (held ->> 'organization_id' IS NULL OR EXISTS (
        SELECT 1 FROM public.organizations o
         WHERE o.id = (held ->> 'organization_id')::uuid))
    THEN
      RAISE EXCEPTION 'academic.derived_row_guard' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.refuse_derived_academic_row_write()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER terms_derived_row_guard
  BEFORE UPDATE OR DELETE ON public.terms
  FOR EACH ROW EXECUTE FUNCTION
    public.refuse_derived_academic_row_write('source_calendar_organization_id');
CREATE TRIGGER subjects_derived_row_guard
  BEFORE UPDATE OR DELETE ON public.subjects
  FOR EACH ROW EXECUTE FUNCTION
    public.refuse_derived_academic_row_write('source_subject_key');
CREATE TRIGGER grade_levels_derived_row_guard
  BEFORE UPDATE OR DELETE ON public.grade_levels
  FOR EACH ROW EXECUTE FUNCTION
    public.refuse_derived_academic_row_write('source_record');
