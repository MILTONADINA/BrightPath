-- STRUCT-SUBJ-006 (features/feature-02-academic-structure.md), audit J115.
-- Every accepted request id of a core-subject draft, bound to the draft it was
-- answered with, also when an identical open draft was returned instead of a
-- new row. The same id then always answers that draft.
-- Nothing existing is altered, seeded or imported: drafts made before this
-- table keep their own intent_id, which is still read.
-- Forward recovery: the table is new. To withdraw it, ship a later migration
-- that drops subject_catalogue_draft_intents.
BEGIN;

CREATE TABLE public.subject_catalogue_draft_intents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  intent_id       varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  draft_id        uuid NOT NULL,
  subject_code    varchar(50) NOT NULL,
  is_core         boolean NOT NULL,
  drafted_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subject_catalogue_draft_intents_scope_key
    UNIQUE (tenant_id, organization_id, intent_id),
  -- An id is bound only to a draft of its own school, author and content.
  CONSTRAINT subject_catalogue_draft_intents_draft_fkey
    FOREIGN KEY (draft_id, tenant_id, organization_id, subject_code, is_core, drafted_by)
    REFERENCES public.subject_catalogue_drafts
      (id, tenant_id, organization_id, subject_code, is_core, drafted_by)
    ON DELETE CASCADE
);

CREATE INDEX subject_catalogue_draft_intents_draft_idx
  ON public.subject_catalogue_draft_intents
    (draft_id, tenant_id, organization_id, subject_code, is_core, drafted_by);

CREATE TRIGGER subject_catalogue_draft_intents_append_only
  BEFORE UPDATE OR DELETE ON public.subject_catalogue_draft_intents
  FOR EACH ROW EXECUTE FUNCTION public.subject_catalogue_append_only();

ALTER TABLE public.subject_catalogue_draft_intents ENABLE ROW LEVEL SECURITY;

CREATE POLICY subject_catalogue_draft_intents_deny_direct
  ON public.subject_catalogue_draft_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.subject_catalogue_draft_intents
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.subject_catalogue_draft_intents
  TO service_role;

COMMIT;
