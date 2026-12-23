-- Feature 33 FR-016, FR-018: the producer of security_retention_policies.
-- Publication appends the row the incident evidence reader already reads. No
-- retention period is seeded, defaulted or derived: period_days is only what
-- the school entered in a draft. Additive; no row is changed or imported.
--
-- Restore path: forward recovery. Reversal is a new migration that drops the
-- triggers, then the publications table, then the drafts table. Export the
-- rows first; published rows of security_retention_policies remain valid.
BEGIN;

CREATE TABLE IF NOT EXISTS public.security_retention_policy_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  record_kind VARCHAR(30) NOT NULL CHECK (record_kind IN ('incident_evidence', 'visitor_entry', 'round_observation')),
  retention_class VARCHAR(60) NOT NULL CHECK (length(btrim(retention_class)) > 0),
  period_days INTEGER NOT NULL CHECK (period_days > 0),
  base_version INTEGER NOT NULL CHECK (base_version >= 0),
  reason VARCHAR(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  drafted_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_retention_policy_drafts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT security_retention_policy_drafts_scope_key
    UNIQUE (id, tenant_id, organization_id, drafted_by, record_kind, retention_class)
);
CREATE INDEX IF NOT EXISTS idx_security_retention_policy_drafts_scope
  ON public.security_retention_policy_drafts (tenant_id, organization_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.security_retention_policy_publications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  draft_id UUID NOT NULL,
  drafted_by UUID NOT NULL,
  published_by UUID NOT NULL,
  record_kind VARCHAR(30) NOT NULL,
  retention_class VARCHAR(60) NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  reason VARCHAR(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_retention_policy_publications_two_people CHECK (published_by <> drafted_by),
  CONSTRAINT security_retention_policy_publications_draft_key UNIQUE (draft_id),
  CONSTRAINT security_retention_policy_publications_intent_key UNIQUE (tenant_id, intent_id),
  -- One number per school and kind: the newest version is the newest publication.
  CONSTRAINT security_retention_policy_publications_kind_version_key
    UNIQUE (tenant_id, organization_id, record_kind, version),
  CONSTRAINT security_retention_policy_publications_draft_fk
    FOREIGN KEY (draft_id, tenant_id, organization_id, drafted_by, record_kind, retention_class)
    REFERENCES public.security_retention_policy_drafts
      (id, tenant_id, organization_id, drafted_by, record_kind, retention_class)
    ON DELETE CASCADE,
  CONSTRAINT security_retention_policy_publications_version_fk
    FOREIGN KEY (tenant_id, organization_id, record_kind, retention_class, version)
    REFERENCES public.security_retention_policies (tenant_id, organization_id, record_kind, retention_class, version)
    ON DELETE CASCADE
);

DROP TRIGGER IF EXISTS security_retention_policy_drafts_immutable
  ON public.security_retention_policy_drafts;
CREATE TRIGGER security_retention_policy_drafts_immutable
  BEFORE UPDATE OR DELETE ON public.security_retention_policy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change();
DROP TRIGGER IF EXISTS security_retention_policy_drafts_no_truncate
  ON public.security_retention_policy_drafts;
CREATE TRIGGER security_retention_policy_drafts_no_truncate
  BEFORE TRUNCATE ON public.security_retention_policy_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_governed_record_reject_change();

DROP TRIGGER IF EXISTS security_retention_policy_publications_immutable
  ON public.security_retention_policy_publications;
CREATE TRIGGER security_retention_policy_publications_immutable
  BEFORE UPDATE OR DELETE ON public.security_retention_policy_publications
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change();
DROP TRIGGER IF EXISTS security_retention_policy_publications_no_truncate
  ON public.security_retention_policy_publications;
CREATE TRIGGER security_retention_policy_publications_no_truncate
  BEFORE TRUNCATE ON public.security_retention_policy_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_governed_record_reject_change();

DROP TRIGGER IF EXISTS security_retention_policies_immutable
  ON public.security_retention_policies;
CREATE TRIGGER security_retention_policies_immutable
  BEFORE UPDATE OR DELETE ON public.security_retention_policies
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change();

ALTER TABLE public.security_retention_policy_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_retention_policy_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.security_retention_policy_drafts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.security_retention_policy_publications FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS security_retention_policy_drafts_deny_direct ON public.security_retention_policy_drafts;
CREATE POLICY security_retention_policy_drafts_deny_direct ON public.security_retention_policy_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS security_retention_policy_publications_deny_direct ON public.security_retention_policy_publications;
CREATE POLICY security_retention_policy_publications_deny_direct ON public.security_retention_policy_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
