-- Feature 55 GR-01..GR-04: versioned, two-person governed records.
--
-- platform_record_drafts / platform_record_publications: CONTROL_PLANE (no
-- tenant_id; scope is derived on the server from the named platform operator).
-- school_record_drafts / school_record_publications: school data, predicated by
-- tenant_id and the leaf organization_id on every backend query.
--
-- All four are append-only. No row is seeded and no existing table is changed.
--
-- Scope classes (feature 14 FR-014):
--   platform_record_drafts        CONTROL_PLANE  owner: platform operations (feature 55); operator drafts, no operator route
--   platform_record_publications  CONTROL_PLANE  owner: platform operations (feature 55); second-operator publications
--
-- Forward recovery: additive. A fault is corrected by a new migration or by a
-- new published version. Reversal is a new migration that removes, in this
-- order, school_record_publications, school_record_drafts,
-- platform_record_publications, platform_record_drafts and the function
-- bp_governed_record_append_only(); export the rows first.
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_governed_record_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'governed records are append-only (%)', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END;
$$;
REVOKE ALL ON FUNCTION public.bp_governed_record_append_only() FROM PUBLIC, anon, authenticated;

--   platform_record_drafts  CONTROL_PLANE  owner: platform operations (feature 55)
CREATE TABLE public.platform_record_drafts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family         varchar(48)  NOT NULL CHECK (family ~ '^[a-z][a-z_]*$'),
  record_key     varchar(300) NOT NULL CHECK (btrim(record_key) <> ''),
  version        integer      NOT NULL CHECK (version >= 1),
  content        jsonb        NOT NULL,
  drafted_by     uuid         NOT NULL,
  drafted_at     timestamptz(6) NOT NULL DEFAULT now(),
  intent_id      uuid         NOT NULL,
  request_digest char(64)     NOT NULL,
  CONSTRAINT platform_record_drafts_version_key UNIQUE (family, record_key, version),
  CONSTRAINT platform_record_drafts_intent_key UNIQUE (intent_id),
  CONSTRAINT platform_record_drafts_author_key UNIQUE (id, drafted_by)
);

--   platform_record_publications  CONTROL_PLANE  owner: platform operations (feature 55)
CREATE TABLE public.platform_record_publications (
  draft_id       uuid PRIMARY KEY,
  drafted_by     uuid         NOT NULL,
  published_by   uuid         NOT NULL,
  published_at   timestamptz(6) NOT NULL DEFAULT now(),
  intent_id      uuid         NOT NULL,
  request_digest char(64)     NOT NULL,
  CONSTRAINT platform_record_publications_two_people CHECK (published_by <> drafted_by),
  CONSTRAINT platform_record_publications_draft_fk FOREIGN KEY (draft_id, drafted_by)
    REFERENCES public.platform_record_drafts (id, drafted_by) ON DELETE RESTRICT,
  CONSTRAINT platform_record_publications_author_key UNIQUE (draft_id, drafted_by),
  CONSTRAINT platform_record_publications_intent_key UNIQUE (intent_id)
);

CREATE TABLE public.school_record_drafts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid         NOT NULL REFERENCES public.tenants (id) ON DELETE RESTRICT,
  organization_id uuid         NOT NULL,
  family          varchar(48)  NOT NULL CHECK (family ~ '^[a-z][a-z_]*$'),
  record_key      varchar(300) NOT NULL CHECK (btrim(record_key) <> ''),
  version         integer      NOT NULL CHECK (version >= 1),
  content         jsonb        NOT NULL,
  drafted_by      uuid         NOT NULL,
  drafted_at      timestamptz(6) NOT NULL DEFAULT now(),
  intent_id       uuid         NOT NULL,
  request_digest  char(64)     NOT NULL,
  CONSTRAINT school_record_drafts_school_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT school_record_drafts_version_key
    UNIQUE (tenant_id, organization_id, family, record_key, version),
  CONSTRAINT school_record_drafts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT school_record_drafts_scope_key UNIQUE (id, tenant_id, organization_id, drafted_by)
);

CREATE TABLE public.school_record_publications (
  draft_id        uuid PRIMARY KEY,
  tenant_id       uuid         NOT NULL,
  organization_id uuid         NOT NULL,
  drafted_by      uuid         NOT NULL,
  published_by    uuid         NOT NULL,
  published_at    timestamptz(6) NOT NULL DEFAULT now(),
  intent_id       uuid         NOT NULL,
  request_digest  char(64)     NOT NULL,
  CONSTRAINT school_record_publications_two_people CHECK (published_by <> drafted_by),
  CONSTRAINT school_record_publications_draft_fk
    FOREIGN KEY (draft_id, tenant_id, organization_id, drafted_by)
    REFERENCES public.school_record_drafts (id, tenant_id, organization_id, drafted_by)
    ON DELETE RESTRICT,
  CONSTRAINT school_record_publications_scope_key
    UNIQUE (draft_id, tenant_id, organization_id, drafted_by),
  CONSTRAINT school_record_publications_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX school_record_publications_school_idx
  ON public.school_record_publications (tenant_id, organization_id);

CREATE TRIGGER platform_record_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.platform_record_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER platform_record_drafts_no_truncate
  BEFORE TRUNCATE ON public.platform_record_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER platform_record_publications_append_only
  BEFORE UPDATE OR DELETE ON public.platform_record_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER platform_record_publications_no_truncate
  BEFORE TRUNCATE ON public.platform_record_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER school_record_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.school_record_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER school_record_drafts_no_truncate
  BEFORE TRUNCATE ON public.school_record_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER school_record_publications_append_only
  BEFORE UPDATE OR DELETE ON public.school_record_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER school_record_publications_no_truncate
  BEFORE TRUNCATE ON public.school_record_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();

ALTER TABLE public.platform_record_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_record_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_record_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_record_publications ENABLE ROW LEVEL SECURITY;

CREATE POLICY platform_record_drafts_deny_direct ON public.platform_record_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY platform_record_publications_deny_direct ON public.platform_record_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY school_record_drafts_deny_direct ON public.school_record_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY school_record_publications_deny_direct ON public.school_record_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.platform_record_drafts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.platform_record_publications FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.school_record_drafts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.school_record_publications FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT ON public.platform_record_drafts TO service_role;
GRANT SELECT, INSERT ON public.platform_record_publications TO service_role;
GRANT SELECT, INSERT ON public.school_record_drafts TO service_role;
GRANT SELECT, INSERT ON public.school_record_publications TO service_role;

COMMIT;
