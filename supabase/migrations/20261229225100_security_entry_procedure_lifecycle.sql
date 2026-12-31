-- Feature 33 FR-016, FR-017: the producer of security_entry_procedures.
-- A version is drafted, then published by a different person; publication
-- appends the security_entry_procedures row the visitor register already reads.
-- Additive: two new tables, one reject function, append-only triggers on the
-- new tables and on security_entry_procedures. No row is changed or imported.
--
-- Restore path: forward recovery. Reversal is a new migration that drops the
-- triggers, then the publications table, then the drafts table, then the
-- function (after the later migrations of this block that use it). Export the
-- rows first; published rows of security_entry_procedures remain valid.
BEGIN;

CREATE OR REPLACE FUNCTION public.bpa_governed_record_reject_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- A row may still leave with its tenant or school (ON DELETE CASCADE).
  IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION '% is append-only (%)', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_governed_record_reject_change()
  FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.security_entry_procedure_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  required_fields TEXT[] NOT NULL DEFAULT '{}' CHECK (
    required_fields <@ ARRAY['id_document_number', 'phone', 'email']::TEXT[]
  ),
  retention_class VARCHAR(60) NOT NULL CHECK (length(btrim(retention_class)) > 0),
  day_boundary_minutes INTEGER NOT NULL CHECK (day_boundary_minutes BETWEEN 0 AND 1439),
  base_version INTEGER NOT NULL CHECK (base_version >= 0),
  reason VARCHAR(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  drafted_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_entry_procedure_drafts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT security_entry_procedure_drafts_scope_key
    UNIQUE (id, tenant_id, organization_id, drafted_by)
);
CREATE INDEX IF NOT EXISTS idx_security_entry_procedure_drafts_scope
  ON public.security_entry_procedure_drafts (tenant_id, organization_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.security_entry_procedure_publications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  draft_id UUID NOT NULL,
  drafted_by UUID NOT NULL,
  published_by UUID NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  reason VARCHAR(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_entry_procedure_publications_two_people CHECK (published_by <> drafted_by),
  CONSTRAINT security_entry_procedure_publications_draft_key UNIQUE (draft_id),
  CONSTRAINT security_entry_procedure_publications_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT security_entry_procedure_publications_draft_fk
    FOREIGN KEY (draft_id, tenant_id, organization_id, drafted_by)
    REFERENCES public.security_entry_procedure_drafts (id, tenant_id, organization_id, drafted_by)
    ON DELETE CASCADE,
  CONSTRAINT security_entry_procedure_publications_version_fk
    FOREIGN KEY (tenant_id, organization_id, version)
    REFERENCES public.security_entry_procedures (tenant_id, organization_id, version)
    ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_security_entry_procedure_publications_scope
  ON public.security_entry_procedure_publications (tenant_id, organization_id, version);

DROP TRIGGER IF EXISTS security_entry_procedure_drafts_immutable
  ON public.security_entry_procedure_drafts;
CREATE TRIGGER security_entry_procedure_drafts_immutable
  BEFORE UPDATE OR DELETE ON public.security_entry_procedure_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change();
DROP TRIGGER IF EXISTS security_entry_procedure_drafts_no_truncate
  ON public.security_entry_procedure_drafts;
CREATE TRIGGER security_entry_procedure_drafts_no_truncate
  BEFORE TRUNCATE ON public.security_entry_procedure_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_governed_record_reject_change();

DROP TRIGGER IF EXISTS security_entry_procedure_publications_immutable
  ON public.security_entry_procedure_publications;
CREATE TRIGGER security_entry_procedure_publications_immutable
  BEFORE UPDATE OR DELETE ON public.security_entry_procedure_publications
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change();
DROP TRIGGER IF EXISTS security_entry_procedure_publications_no_truncate
  ON public.security_entry_procedure_publications;
CREATE TRIGGER security_entry_procedure_publications_no_truncate
  BEFORE TRUNCATE ON public.security_entry_procedure_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_governed_record_reject_change();

DROP TRIGGER IF EXISTS security_entry_procedures_immutable
  ON public.security_entry_procedures;
CREATE TRIGGER security_entry_procedures_immutable
  BEFORE UPDATE OR DELETE ON public.security_entry_procedures
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change();

ALTER TABLE public.security_entry_procedure_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_entry_procedure_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.security_entry_procedure_drafts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.security_entry_procedure_publications FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS security_entry_procedure_drafts_deny_direct ON public.security_entry_procedure_drafts;
CREATE POLICY security_entry_procedure_drafts_deny_direct ON public.security_entry_procedure_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS security_entry_procedure_publications_deny_direct ON public.security_entry_procedure_publications;
CREATE POLICY security_entry_procedure_publications_deny_direct ON public.security_entry_procedure_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
