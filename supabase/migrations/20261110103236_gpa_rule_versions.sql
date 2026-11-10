-- FR-008 / US-90.4 (BP-BLUEPRINT-0582-001): a GPA rule is a versioned, append-only
-- record that states every treatment element. The application refuses to store an
-- incomplete rule and refuses to read one as current. No element is defaulted.
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.gpa_rule_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  version_no integer NOT NULL CHECK (version_no >= 1),
  intent_id uuid NOT NULL,
  treatments jsonb NOT NULL CHECK (jsonb_typeof(treatments) = 'object'),
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gpa_rule_versions_version_unique UNIQUE (tenant_id, version_no),
  CONSTRAINT gpa_rule_versions_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS gpa_rule_versions_created_by_fk_idx
  ON public.gpa_rule_versions (created_by);

CREATE OR REPLACE FUNCTION public.gpa_rule_versions_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'gpa_rule_versions rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS gpa_rule_versions_append_only_guard ON public.gpa_rule_versions;
CREATE TRIGGER gpa_rule_versions_append_only_guard
  BEFORE UPDATE OR DELETE ON public.gpa_rule_versions
  FOR EACH ROW EXECUTE FUNCTION public.gpa_rule_versions_append_only();

ALTER TABLE public.gpa_rule_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS gpa_rule_versions_deny_direct ON public.gpa_rule_versions;
CREATE POLICY gpa_rule_versions_deny_direct ON public.gpa_rule_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.gpa_rule_versions FROM anon, authenticated;

COMMIT;
