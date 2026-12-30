-- Feature 04, audit J121: admission_lead_policies: draft, publish and end records.
-- Additive: three new, empty tables and append-only triggers. No existing row
-- is read or rewritten; no period or policy is seeded.
-- Forward recovery: a new migration drops admission_lead_policy_ends, admission_lead_policy_decisions,
-- admission_lead_policy_drafts and the function admission_lead_policy_guard().
BEGIN;

CREATE TABLE IF NOT EXISTS public.admission_lead_policy_drafts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  purpose           varchar(80) NOT NULL CHECK (length(btrim(purpose)) > 0),
  allowed_channels  text[] NOT NULL CHECK (cardinality(allowed_channels) > 0),
  notice_version    varchar(60) NOT NULL CHECK (length(btrim(notice_version)) > 0),
  lawful_basis_ref  varchar(120) NOT NULL CHECK (length(btrim(lawful_basis_ref)) > 0),
  retention_days    integer NOT NULL CHECK (retention_days > 0),
  max_pending_leads integer NOT NULL CHECK (max_pending_leads > 0),
  base_version    integer NOT NULL CHECK (base_version >= 0),
  drafted_by      uuid NOT NULL,
  intent_id       varchar(128) NOT NULL,
  request_digest  char(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, drafted_by, intent_id),
  UNIQUE (tenant_id, organization_id, id)
);

CREATE TABLE IF NOT EXISTS public.admission_lead_policy_decisions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  draft_id        uuid NOT NULL,
  policy_id       uuid NOT NULL REFERENCES public.admission_lead_policies(id) ON DELETE CASCADE,
  decided_by      uuid NOT NULL,
  intent_id       varchar(128) NOT NULL,
  request_digest  char(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (draft_id),
  UNIQUE (tenant_id, organization_id, decided_by, intent_id),
  FOREIGN KEY (tenant_id, organization_id, draft_id)
    REFERENCES public.admission_lead_policy_drafts (tenant_id, organization_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.admission_lead_policy_ends (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  policy_id       uuid NOT NULL REFERENCES public.admission_lead_policies(id) ON DELETE CASCADE,
  ended_by        uuid NOT NULL,
  reason          varchar(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  intent_id       varchar(128) NOT NULL,
  request_digest  char(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (policy_id)
);

-- Append-only; a row leaves only with the removal of its tenant.
CREATE OR REPLACE FUNCTION public.admission_lead_policy_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.tenants AS tenant WHERE tenant.id = OLD.tenant_id
    ) THEN
      RETURN OLD;
    END IF;
  END IF;
  RAISE EXCEPTION 'admission_lead_policy.append_only' USING ERRCODE = 'check_violation';
END;
$$;
REVOKE ALL ON FUNCTION public.admission_lead_policy_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS admission_lead_policy_drafts_append_only ON public.admission_lead_policy_drafts;
CREATE TRIGGER admission_lead_policy_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.admission_lead_policy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.admission_lead_policy_guard();
ALTER TABLE public.admission_lead_policy_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS admission_lead_policy_drafts_deny_direct ON public.admission_lead_policy_drafts;
CREATE POLICY admission_lead_policy_drafts_deny_direct ON public.admission_lead_policy_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.admission_lead_policy_drafts FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS admission_lead_policy_decisions_append_only ON public.admission_lead_policy_decisions;
CREATE TRIGGER admission_lead_policy_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.admission_lead_policy_decisions
  FOR EACH ROW EXECUTE FUNCTION public.admission_lead_policy_guard();
ALTER TABLE public.admission_lead_policy_decisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS admission_lead_policy_decisions_deny_direct ON public.admission_lead_policy_decisions;
CREATE POLICY admission_lead_policy_decisions_deny_direct ON public.admission_lead_policy_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.admission_lead_policy_decisions FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS admission_lead_policy_ends_append_only ON public.admission_lead_policy_ends;
CREATE TRIGGER admission_lead_policy_ends_append_only
  BEFORE UPDATE OR DELETE ON public.admission_lead_policy_ends
  FOR EACH ROW EXECUTE FUNCTION public.admission_lead_policy_guard();
ALTER TABLE public.admission_lead_policy_ends ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS admission_lead_policy_ends_deny_direct ON public.admission_lead_policy_ends;
CREATE POLICY admission_lead_policy_ends_deny_direct ON public.admission_lead_policy_ends
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.admission_lead_policy_ends FROM PUBLIC, anon, authenticated;

COMMIT;
