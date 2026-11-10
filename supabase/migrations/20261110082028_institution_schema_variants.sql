-- feature-24 (BPA-LOCALE-POLICY): closed catalogue of explicitly admitted
-- institution schema variants (FR-009, BP-ACADEMIC-LEVEL-001, BP-ACADEMIC-SUBJECT-001).
--
-- A variant (curriculum, calendar or accreditor contract) configures a school only
-- after it is explicitly selected and admitted by a recorded decision. The catalogue
-- is global (no tenant wildcard): it carries no tenant_id, is written only by the
-- platform's reviewed admission process, and is read-only to every client role.
-- It is deliberately EMPTY: CBC, KCSE, WAEC and a term calendar are fixtures, never
-- rows here, so every selection answers 422 "unavailable pending its own schema".
--
-- Expand-only: adds one table. No existing row or column changes.

BEGIN;

CREATE TABLE IF NOT EXISTS public.institution_schema_variants (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind                text NOT NULL CHECK (kind IN ('curriculum', 'calendar', 'accreditor')),
  name                varchar(100) NOT NULL CHECK (btrim(name) <> ''),
  version             varchar(50) NOT NULL CHECK (btrim(version) <> ''),
  institution_type    text NOT NULL CHECK (
    institution_type IN ('PRE_PRIMARY', 'PRIMARY', 'SECONDARY', 'TERTIARY', 'TVET')
  ),
  admitted_by_decision text NOT NULL CHECK (btrim(admitted_by_decision) <> ''),
  admitted_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT institution_schema_variants_identity_key
    UNIQUE (kind, name, version, institution_type)
);

-- Admitted variants are immutable history: a change is a new row, never an update.
CREATE OR REPLACE FUNCTION public.institution_schema_variants_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'institution schema variants are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS institution_schema_variants_immutable ON public.institution_schema_variants;
CREATE TRIGGER institution_schema_variants_immutable
  BEFORE UPDATE OR DELETE ON public.institution_schema_variants
  FOR EACH ROW EXECUTE FUNCTION public.institution_schema_variants_immutable();

ALTER TABLE public.institution_schema_variants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS institution_schema_variants_deny_direct ON public.institution_schema_variants;
CREATE POLICY institution_schema_variants_deny_direct ON public.institution_schema_variants
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.institution_schema_variants FROM anon, authenticated;

COMMIT;
