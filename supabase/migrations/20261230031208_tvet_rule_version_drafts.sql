-- J160-AUTHORITY-DATA and J160-CERTIFICATION-SOURCE (feature 91): a regulator
-- authority version, an accreditor vocabulary version and a certification rule
-- version are drafted by one person and published by another. A draft is kept
-- as sent and is never changed. It is published when a version row carries its
-- id as intent_id, or ended (rejected or withdrawn) by one row that keeps the
-- reason. Every act stores its own intent: who, which school, what content.
-- Review declarations (gate 73)
-- Restore path: additive. Three new tables and one nullable column on each of
--   the three version tables; reversal is a new migration that drops them.
--   Drafts, endings, intents and document dates written since apply are lost.
-- End of review declarations.
BEGIN;

ALTER TABLE public.regulator_authority_versions
  ADD COLUMN IF NOT EXISTS source_document_date date;
ALTER TABLE public.accreditor_vocabulary_versions
  ADD COLUMN IF NOT EXISTS source_document_date date;
ALTER TABLE public.certification_rule_versions
  ADD COLUMN IF NOT EXISTS source_document_date date;

CREATE TABLE public.tvet_rule_drafts (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN
    ('regulator_authority', 'accreditor_vocabulary', 'certification_rule')),
  subject_id uuid NOT NULL,
  seq bigint GENERATED ALWAYS AS IDENTITY,
  base_version_no integer NOT NULL CHECK (base_version_no >= 0),
  subject_name text NOT NULL CHECK (length(btrim(subject_name)) > 0),
  source_document_ref text NOT NULL CHECK (length(btrim(source_document_ref)) > 0),
  source_document_date date NOT NULL,
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  draft_digest varchar(64) NOT NULL,
  author_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION
);
CREATE INDEX tvet_rule_drafts_page
  ON public.tvet_rule_drafts (tenant_id, organization_id, family, id);
CREATE INDEX tvet_rule_drafts_subject
  ON public.tvet_rule_drafts (tenant_id, organization_id, family, subject_id, seq);

CREATE TABLE public.tvet_rule_draft_endings (
  draft_id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('rejected', 'withdrawn')),
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  ended_by uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, organization_id, draft_id)
    REFERENCES public.tvet_rule_drafts(tenant_id, organization_id, id)
    ON DELETE CASCADE
);

CREATE TABLE public.tvet_rule_draft_intents (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  intent_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  actor_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  act text NOT NULL CHECK (act IN ('draft', 'publish', 'reject', 'withdraw')),
  draft_id uuid NOT NULL,
  content_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id, draft_id)
    REFERENCES public.tvet_rule_drafts(tenant_id, organization_id, id)
    ON DELETE CASCADE
);
CREATE INDEX tvet_rule_draft_intents_draft
  ON public.tvet_rule_draft_intents (tenant_id, organization_id, draft_id);

CREATE FUNCTION public.tvet_rule_drafts_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'TVET_RULE_DRAFT_APPEND_ONLY';
END;
$$;

DO $$
DECLARE name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['tvet_rule_drafts',
    'tvet_rule_draft_endings', 'tvet_rule_draft_intents'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', name);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated, service_role', name);
    EXECUTE format('GRANT SELECT, INSERT ON public.%I TO service_role', name);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)',
      name || '_no_client', name);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.tvet_rule_drafts_append_only()',
      name || '_immutable', name);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.tvet_rule_drafts_append_only()',
      name || '_no_truncate', name);
  END LOOP;
END;
$$;

COMMIT;
