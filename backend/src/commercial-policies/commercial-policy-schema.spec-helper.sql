-- INV-AUTHZ-564: the governed lifecycle of tenant_cancellation_policies
-- (BP-TENANT-CANCEL-001) and subscription_policies (O-93-1). Platform
-- control-plane class: drafted by one operator, published by another.
-- commercial_policy_drafts.tenant_id NULL is the declared platform default of
-- the subscription family only. Both tables are append-only, RLS-enabled and
-- closed to browser roles. No term is seeded. Existing rows are untouched.
-- One existing table changes: tenant_cancellation_policies refuses UPDATE.
-- Forward recovery: a wrong version is superseded by publishing a new one.
-- Scope classes:
--   commercial_policy_drafts        CONTROL_PLANE  owner: platform commercial policy; NULL tenant is the platform default
--   commercial_policy_publications  CONTROL_PLANE  owner: platform commercial policy
BEGIN;

CREATE TABLE public.commercial_policy_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family text NOT NULL CHECK (family IN ('cancellation', 'subscription')),
  tenant_id uuid REFERENCES public.tenants (id) ON DELETE RESTRICT,
  terms jsonb NOT NULL CHECK (jsonb_typeof(terms) = 'object'),
  effective_from timestamptz,
  valid_to timestamptz,
  reason text NOT NULL CHECK (length(reason) BETWEEN 3 AND 500),
  drafted_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  request_digest text NOT NULL CHECK (length(request_digest) = 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT commercial_policy_drafts_scope
    CHECK (family <> 'cancellation' OR tenant_id IS NOT NULL),
  CONSTRAINT commercial_policy_drafts_window
    CHECK (family <> 'subscription' OR valid_to IS NULL),
  CONSTRAINT commercial_policy_drafts_intent
    UNIQUE NULLS NOT DISTINCT (family, tenant_id, intent_id),
  CONSTRAINT commercial_policy_drafts_author UNIQUE (id, drafted_by)
);
CREATE INDEX commercial_policy_drafts_page
  ON public.commercial_policy_drafts (tenant_id, family, created_at DESC, id DESC);

CREATE TABLE public.commercial_policy_publications (
  draft_id uuid PRIMARY KEY,
  tenant_id uuid REFERENCES public.tenants (id) ON DELETE RESTRICT,
  drafted_by uuid NOT NULL,
  published_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  policy_id uuid NOT NULL UNIQUE,
  published_at timestamptz NOT NULL,
  CONSTRAINT commercial_policy_publications_draft
    FOREIGN KEY (draft_id, drafted_by)
    REFERENCES public.commercial_policy_drafts (id, drafted_by) ON DELETE RESTRICT,
  CONSTRAINT commercial_policy_publications_two_people
    CHECK (published_by <> drafted_by)
);

CREATE INDEX commercial_policy_publications_scope
  ON public.commercial_policy_publications (tenant_id);

CREATE FUNCTION public.commercial_policy_append_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN RAISE EXCEPTION 'commercial policy history is append-only'; END $$;

CREATE TRIGGER commercial_policy_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.commercial_policy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.commercial_policy_append_only();
CREATE TRIGGER commercial_policy_drafts_no_truncate
  BEFORE TRUNCATE ON public.commercial_policy_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.commercial_policy_append_only();
CREATE TRIGGER commercial_policy_publications_append_only
  BEFORE UPDATE OR DELETE ON public.commercial_policy_publications
  FOR EACH ROW EXECUTE FUNCTION public.commercial_policy_append_only();
CREATE TRIGGER commercial_policy_publications_no_truncate
  BEFORE TRUNCATE ON public.commercial_policy_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.commercial_policy_append_only();
-- A published cancellation version is superseded, never edited. Deletion is
-- already refused by tenant_cancellation_policies_no_delete.
CREATE TRIGGER tenant_cancellation_policies_no_update
  BEFORE UPDATE ON public.tenant_cancellation_policies
  FOR EACH ROW EXECUTE FUNCTION public.commercial_policy_append_only();

ALTER TABLE public.commercial_policy_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commercial_policy_publications ENABLE ROW LEVEL SECURITY;
CREATE POLICY commercial_policy_drafts_deny_direct ON public.commercial_policy_drafts
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY commercial_policy_publications_deny_direct ON public.commercial_policy_publications
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.commercial_policy_drafts, public.commercial_policy_publications
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.commercial_policy_drafts,
  public.commercial_policy_publications TO service_role;
REVOKE ALL ON FUNCTION public.commercial_policy_append_only()
  FROM PUBLIC, anon, authenticated;
COMMIT;
