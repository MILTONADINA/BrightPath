-- b0101 admission chain: a tertiary policy or programme offering is drafted by
-- one person and published by another. Both tables are append-only.
-- Rollback (forward-fix preferred): DROP TABLE public.tertiary_publication_acts,
-- public.tertiary_publication_drafts. Rows written since apply are lost.
BEGIN;

CREATE TABLE public.tertiary_publication_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  subject text NOT NULL CHECK (subject IN ('policy', 'offering')),
  subject_key text NOT NULL CHECK (btrim(subject_key) <> '' AND char_length(subject_key) <= 200),
  version_no integer NOT NULL CHECK (version_no >= 1),
  content jsonb NOT NULL,
  author_id uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_publication_drafts_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_publication_drafts_version_key
    UNIQUE (tenant_id, organization_id, subject, subject_key, version_no),
  CONSTRAINT tertiary_publication_drafts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_publication_drafts_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT
);

CREATE TABLE public.tertiary_publication_acts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  act text NOT NULL CHECK (act IN ('publish', 'withdraw')),
  draft_id uuid,
  result_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  content jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_publication_acts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_publication_acts_draft_fk FOREIGN KEY (tenant_id, organization_id, draft_id)
    REFERENCES public.tertiary_publication_drafts (tenant_id, organization_id, id),
  CONSTRAINT tertiary_publication_acts_publish_draft
    CHECK ((act = 'publish') = (draft_id IS NOT NULL)),
  CONSTRAINT tertiary_publication_acts_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX tertiary_publication_acts_one_publish
  ON public.tertiary_publication_acts (tenant_id, organization_id, draft_id) WHERE act = 'publish';

ALTER TABLE public.tertiary_publication_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY tertiary_publication_drafts_deny_direct ON public.tertiary_publication_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER tertiary_publication_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_publication_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();
CREATE TRIGGER tertiary_publication_drafts_no_truncate
  BEFORE TRUNCATE ON public.tertiary_publication_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

ALTER TABLE public.tertiary_publication_acts ENABLE ROW LEVEL SECURITY;
CREATE POLICY tertiary_publication_acts_deny_direct ON public.tertiary_publication_acts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER tertiary_publication_acts_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_publication_acts
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();
CREATE TRIGGER tertiary_publication_acts_no_truncate
  BEFORE TRUNCATE ON public.tertiary_publication_acts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

COMMIT;
