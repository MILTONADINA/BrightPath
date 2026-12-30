-- Feature 55 GR-01..GR-04: versioned, two-person governed records.
--
-- Every family keeps its values in typed columns; no table holds JSON.
--
-- platform_record_drafts / platform_record_publications and the three tables
-- governed_{catalogue_entry,webhook_retention,job_retention}_fields: platform-wide
-- records (no tenant_id; scope is derived on the server from the named platform
-- operator).
-- governed_callback_account_{drafts,publications,schools}: a callback route
-- belongs to a tenant, so tenant_id is a required column.
-- school_record_drafts / school_governed_record_publications and
-- governed_{evidence_hold,exam_result}_fields: school data, predicated by
-- tenant_id and the leaf organization_id on every backend query.
--
-- All are append-only. No row is seeded and no existing table is changed.
--
-- Forward recovery: additive. A fault is corrected by a new migration or by a
-- new published version. Reversal is a new migration that removes, in this
-- order, the seven field and school tables, school_governed_record_publications,
-- school_record_drafts, the callback publications and drafts,
-- platform_record_publications, platform_record_drafts and the three functions
-- bp_governed_record_*(); export the rows first.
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

-- Platform-wide records only; a record that belongs to a tenant has its own tables.
--   platform_record_drafts  CONTROL_PLANE  owner: platform operations (feature 55)
CREATE TABLE public.platform_record_drafts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family         varchar(48)  NOT NULL
    CHECK (family IN ('operation_catalogue_entry', 'webhook_retention', 'job_retention')),
  record_key     varchar(300) NOT NULL CHECK (btrim(record_key) <> ''),
  version        integer      NOT NULL CHECK (version >= 1),
  drafted_by     uuid         NOT NULL,
  drafted_at     timestamptz(6) NOT NULL DEFAULT now(),
  intent_id      uuid         NOT NULL,
  request_digest char(64)     NOT NULL,
  CONSTRAINT platform_record_drafts_version_key UNIQUE (family, record_key, version),
  CONSTRAINT platform_record_drafts_intent_key UNIQUE (intent_id),
  CONSTRAINT platform_record_drafts_author_key UNIQUE (id, drafted_by),
  CONSTRAINT platform_record_drafts_family_key UNIQUE (id, family)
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

CREATE TABLE public.governed_catalogue_entry_fields (
  draft_id uuid PRIMARY KEY,
  family   varchar(48) NOT NULL DEFAULT 'operation_catalogue_entry' CHECK (family = 'operation_catalogue_entry'),
  catalogue_operation_id text NOT NULL,
  operation_class  text   NOT NULL,
  artifact_member  text   NOT NULL,
  binding          text   NOT NULL,
  requirement_id   text   NOT NULL,
  acceptance_ids   text[] NOT NULL,
  scope_kind       text   NOT NULL,
  data_class       text   NOT NULL,
  effect_class     text   NOT NULL,
  authn_class      text   NOT NULL,
  dependencies     text[] NOT NULL,
  gates            text[] NOT NULL,
  audit_policy     text   NOT NULL,
  recovery_path    text   NOT NULL,
  digest           text   NOT NULL,
  CONSTRAINT governed_catalogue_entry_fields_draft_fk FOREIGN KEY (draft_id, family)
    REFERENCES public.platform_record_drafts (id, family) ON DELETE RESTRICT,
  CONSTRAINT governed_catalogue_entry_fields_family_key UNIQUE (draft_id, family)
);

CREATE TABLE public.governed_webhook_retention_fields (
  draft_id uuid PRIMARY KEY,
  family   varchar(48) NOT NULL DEFAULT 'webhook_retention' CHECK (family = 'webhook_retention'),
  outbox_retention_days  integer NOT NULL,
  history_retention_days integer NOT NULL,
  decision_ref           text    NOT NULL,
  CONSTRAINT governed_webhook_retention_fields_draft_fk FOREIGN KEY (draft_id, family)
    REFERENCES public.platform_record_drafts (id, family) ON DELETE RESTRICT,
  CONSTRAINT governed_webhook_retention_fields_family_key UNIQUE (draft_id, family)
);

CREATE TABLE public.governed_job_retention_fields (
  draft_id uuid PRIMARY KEY,
  family   varchar(48) NOT NULL DEFAULT 'job_retention' CHECK (family = 'job_retention'),
  queue                   text    NOT NULL,
  completed_retention_days integer NOT NULL,
  terminal_retention_days  integer NOT NULL,
  effective_at            timestamptz(6) NOT NULL,
  reason                  text    NOT NULL,
  CONSTRAINT governed_job_retention_fields_draft_fk FOREIGN KEY (draft_id, family)
    REFERENCES public.platform_record_drafts (id, family) ON DELETE RESTRICT,
  CONSTRAINT governed_job_retention_fields_family_key UNIQUE (draft_id, family)
);

-- The route key is global: one series per route across every tenant.
CREATE TABLE public.governed_callback_account_drafts (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid         NOT NULL REFERENCES public.tenants (id) ON DELETE RESTRICT,
  record_key           varchar(300) NOT NULL CHECK (btrim(record_key) <> ''),
  version              integer      NOT NULL CHECK (version >= 1),
  provider_operation   text         NOT NULL,
  environment          text         NOT NULL CHECK (environment IN ('sandbox', 'production')),
  provider_account_ref text         NOT NULL,
  key_refs             text[]       NOT NULL,
  enabled              boolean      NOT NULL,
  drafted_by           uuid         NOT NULL,
  drafted_at           timestamptz(6) NOT NULL DEFAULT now(),
  intent_id            uuid         NOT NULL,
  request_digest       char(64)     NOT NULL,
  CONSTRAINT governed_callback_account_drafts_route_check
    CHECK (record_key = provider_operation || '|' || environment || '|' || provider_account_ref),
  CONSTRAINT governed_callback_account_drafts_version_key UNIQUE (record_key, version),
  CONSTRAINT governed_callback_account_drafts_intent_key UNIQUE (intent_id),
  CONSTRAINT governed_callback_account_drafts_author_key UNIQUE (id, tenant_id, drafted_by),
  CONSTRAINT governed_callback_account_drafts_tenant_key UNIQUE (id, tenant_id)
);

CREATE TABLE public.governed_callback_account_publications (
  draft_id       uuid PRIMARY KEY,
  tenant_id      uuid         NOT NULL,
  drafted_by     uuid         NOT NULL,
  published_by   uuid         NOT NULL,
  published_at   timestamptz(6) NOT NULL DEFAULT now(),
  intent_id      uuid         NOT NULL,
  request_digest char(64)     NOT NULL,
  CONSTRAINT governed_callback_account_publications_two_people CHECK (published_by <> drafted_by),
  CONSTRAINT governed_callback_account_publications_draft_fk
    FOREIGN KEY (draft_id, tenant_id, drafted_by)
    REFERENCES public.governed_callback_account_drafts (id, tenant_id, drafted_by)
    ON DELETE RESTRICT,
  CONSTRAINT governed_callback_account_publications_author_key
    UNIQUE (draft_id, tenant_id, drafted_by),
  CONSTRAINT governed_callback_account_publications_intent_key UNIQUE (intent_id)
);

-- A row only when the route belongs to one school of its tenant.
CREATE TABLE public.governed_callback_account_schools (
  draft_id        uuid PRIMARY KEY,
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  CONSTRAINT governed_callback_account_schools_draft_fk FOREIGN KEY (draft_id, tenant_id)
    REFERENCES public.governed_callback_account_drafts (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT governed_callback_account_schools_school_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT governed_callback_account_schools_tenant_key UNIQUE (draft_id, tenant_id)
);

CREATE TABLE public.school_record_drafts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid         NOT NULL REFERENCES public.tenants (id) ON DELETE RESTRICT,
  organization_id uuid         NOT NULL,
  family          varchar(48)  NOT NULL
    CHECK (family IN ('evidence_hold', 'national_exam_result')),
  record_key      varchar(300) NOT NULL CHECK (btrim(record_key) <> ''),
  version         integer      NOT NULL CHECK (version >= 1),
  drafted_by      uuid         NOT NULL,
  drafted_at      timestamptz(6) NOT NULL DEFAULT now(),
  intent_id       uuid         NOT NULL,
  request_digest  char(64)     NOT NULL,
  CONSTRAINT school_record_drafts_school_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT school_record_drafts_version_key
    UNIQUE (tenant_id, organization_id, family, record_key, version),
  CONSTRAINT school_record_drafts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT school_record_drafts_scope_key UNIQUE (id, tenant_id, organization_id, drafted_by),
  CONSTRAINT school_record_drafts_family_key
    UNIQUE (id, tenant_id, organization_id, family)
);

CREATE TABLE public.school_governed_record_publications (
  draft_id        uuid PRIMARY KEY,
  tenant_id       uuid         NOT NULL,
  organization_id uuid         NOT NULL,
  drafted_by      uuid         NOT NULL,
  published_by    uuid         NOT NULL,
  published_at    timestamptz(6) NOT NULL DEFAULT now(),
  intent_id       uuid         NOT NULL,
  request_digest  char(64)     NOT NULL,
  CONSTRAINT school_governed_record_publications_two_people CHECK (published_by <> drafted_by),
  CONSTRAINT school_governed_record_publications_draft_fk
    FOREIGN KEY (draft_id, tenant_id, organization_id, drafted_by)
    REFERENCES public.school_record_drafts (id, tenant_id, organization_id, drafted_by)
    ON DELETE RESTRICT,
  CONSTRAINT school_governed_record_publications_scope_key
    UNIQUE (draft_id, tenant_id, organization_id, drafted_by),
  CONSTRAINT school_governed_record_publications_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX school_governed_record_publications_school_idx
  ON public.school_governed_record_publications (tenant_id, organization_id);

CREATE TABLE public.governed_evidence_hold_fields (
  draft_id        uuid PRIMARY KEY,
  tenant_id       uuid        NOT NULL,
  organization_id uuid        NOT NULL,
  family          varchar(48) NOT NULL DEFAULT 'evidence_hold' CHECK (family = 'evidence_hold'),
  action          text        NOT NULL CHECK (action IN ('PLACE', 'RELEASE')),
  target_type     text        NOT NULL
    CHECK (target_type IN ('file_object', 'file_record', 'conversation_message')),
  target_id       uuid        NOT NULL,
  hold_ref        text        NOT NULL,
  purpose         text        NOT NULL,
  legal_hold      boolean     NOT NULL,
  expires_at      timestamptz(6),
  CONSTRAINT governed_evidence_hold_fields_draft_fk FOREIGN KEY (draft_id, tenant_id, organization_id, family)
    REFERENCES public.school_record_drafts (id, tenant_id, organization_id, family)
    ON DELETE RESTRICT,
  CONSTRAINT governed_evidence_hold_fields_scope_key
    UNIQUE (draft_id, tenant_id, organization_id, family)
);
CREATE INDEX governed_evidence_hold_fields_school_idx
  ON public.governed_evidence_hold_fields (tenant_id, organization_id);

CREATE TABLE public.governed_exam_result_fields (
  draft_id        uuid PRIMARY KEY,
  tenant_id       uuid        NOT NULL,
  organization_id uuid        NOT NULL,
  family          varchar(48) NOT NULL DEFAULT 'national_exam_result' CHECK (family = 'national_exam_result'),
  action          text        NOT NULL CHECK (action IN ('RECORD', 'WITHDRAW')),
  student_id      uuid        NOT NULL,
  subject_id      uuid        NOT NULL,
  exam_year       integer     NOT NULL,
  mean_score      double precision,
  grade           text,
  points          integer,
  stream          text,
  CONSTRAINT governed_exam_result_fields_draft_fk FOREIGN KEY (draft_id, tenant_id, organization_id, family)
    REFERENCES public.school_record_drafts (id, tenant_id, organization_id, family)
    ON DELETE RESTRICT,
  CONSTRAINT governed_exam_result_fields_scope_key
    UNIQUE (draft_id, tenant_id, organization_id, family)
);
CREATE INDEX governed_exam_result_fields_school_idx
  ON public.governed_exam_result_fields (tenant_id, organization_id);

-- A draft without its typed record would be a record with no content.
CREATE OR REPLACE FUNCTION public.bp_governed_record_requires_content()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  present boolean;
BEGIN
  present := CASE NEW.family
    WHEN 'operation_catalogue_entry' THEN
      EXISTS (SELECT 1 FROM public.governed_catalogue_entry_fields f WHERE f.draft_id = NEW.id)
    WHEN 'webhook_retention' THEN
      EXISTS (SELECT 1 FROM public.governed_webhook_retention_fields f WHERE f.draft_id = NEW.id)
    WHEN 'job_retention' THEN
      EXISTS (SELECT 1 FROM public.governed_job_retention_fields f WHERE f.draft_id = NEW.id)
    WHEN 'evidence_hold' THEN
      EXISTS (SELECT 1 FROM public.governed_evidence_hold_fields f WHERE f.draft_id = NEW.id)
    WHEN 'national_exam_result' THEN
      EXISTS (SELECT 1 FROM public.governed_exam_result_fields f WHERE f.draft_id = NEW.id)
    ELSE false
  END;
  IF NOT present THEN
    RAISE EXCEPTION 'GOVERNED_RECORD.CONTENT_MISSING (%)', TG_TABLE_NAME
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.bp_governed_record_requires_content() FROM PUBLIC, anon, authenticated;

CREATE CONSTRAINT TRIGGER platform_record_drafts_requires_content
  AFTER INSERT ON public.platform_record_drafts DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_requires_content();
CREATE CONSTRAINT TRIGGER school_record_drafts_requires_content
  AFTER INSERT ON public.school_record_drafts DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_requires_content();

-- One intent id names one platform draft, and one publication, across both
-- table families (the unique rule the single table carried).
CREATE OR REPLACE FUNCTION public.bp_governed_record_intent_once()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  taken boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('governed-intent|' || NEW.intent_id::text, 0));
  taken := CASE TG_ARGV[0]
    WHEN 'governed_callback_account_drafts' THEN
      EXISTS (SELECT 1 FROM public.governed_callback_account_drafts o WHERE o.intent_id = NEW.intent_id)
    WHEN 'platform_record_drafts' THEN
      EXISTS (SELECT 1 FROM public.platform_record_drafts o WHERE o.intent_id = NEW.intent_id)
    WHEN 'governed_callback_account_publications' THEN
      EXISTS (SELECT 1 FROM public.governed_callback_account_publications o WHERE o.intent_id = NEW.intent_id)
    ELSE
      EXISTS (SELECT 1 FROM public.platform_record_publications o WHERE o.intent_id = NEW.intent_id)
  END;
  IF taken THEN
    RAISE EXCEPTION 'GOVERNED_RECORD.INTENT_USED (%)', TG_TABLE_NAME
      USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bp_governed_record_intent_once() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER platform_record_drafts_intent_once
  BEFORE INSERT ON public.platform_record_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_intent_once('governed_callback_account_drafts');
CREATE TRIGGER governed_callback_account_drafts_intent_once
  BEFORE INSERT ON public.governed_callback_account_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_intent_once('platform_record_drafts');
CREATE TRIGGER platform_record_publications_intent_once
  BEFORE INSERT ON public.platform_record_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_intent_once('governed_callback_account_publications');
CREATE TRIGGER governed_callback_account_publications_intent_once
  BEFORE INSERT ON public.governed_callback_account_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_intent_once('platform_record_publications');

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
CREATE TRIGGER governed_catalogue_entry_fields_append_only
  BEFORE UPDATE OR DELETE ON public.governed_catalogue_entry_fields
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_catalogue_entry_fields_no_truncate
  BEFORE TRUNCATE ON public.governed_catalogue_entry_fields
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_webhook_retention_fields_append_only
  BEFORE UPDATE OR DELETE ON public.governed_webhook_retention_fields
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_webhook_retention_fields_no_truncate
  BEFORE TRUNCATE ON public.governed_webhook_retention_fields
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_job_retention_fields_append_only
  BEFORE UPDATE OR DELETE ON public.governed_job_retention_fields
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_job_retention_fields_no_truncate
  BEFORE TRUNCATE ON public.governed_job_retention_fields
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_callback_account_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.governed_callback_account_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_callback_account_drafts_no_truncate
  BEFORE TRUNCATE ON public.governed_callback_account_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_callback_account_publications_append_only
  BEFORE UPDATE OR DELETE ON public.governed_callback_account_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_callback_account_publications_no_truncate
  BEFORE TRUNCATE ON public.governed_callback_account_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_callback_account_schools_append_only
  BEFORE UPDATE OR DELETE ON public.governed_callback_account_schools
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_callback_account_schools_no_truncate
  BEFORE TRUNCATE ON public.governed_callback_account_schools
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER school_record_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.school_record_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER school_record_drafts_no_truncate
  BEFORE TRUNCATE ON public.school_record_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER school_governed_record_publications_append_only
  BEFORE UPDATE OR DELETE ON public.school_governed_record_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER school_governed_record_publications_no_truncate
  BEFORE TRUNCATE ON public.school_governed_record_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_evidence_hold_fields_append_only
  BEFORE UPDATE OR DELETE ON public.governed_evidence_hold_fields
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_evidence_hold_fields_no_truncate
  BEFORE TRUNCATE ON public.governed_evidence_hold_fields
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_exam_result_fields_append_only
  BEFORE UPDATE OR DELETE ON public.governed_exam_result_fields
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER governed_exam_result_fields_no_truncate
  BEFORE TRUNCATE ON public.governed_exam_result_fields
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();

ALTER TABLE public.platform_record_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_record_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.governed_catalogue_entry_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.governed_webhook_retention_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.governed_job_retention_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.governed_callback_account_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.governed_callback_account_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.governed_callback_account_schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_record_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_governed_record_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.governed_evidence_hold_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.governed_exam_result_fields ENABLE ROW LEVEL SECURITY;

CREATE POLICY platform_record_drafts_deny_direct ON public.platform_record_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY platform_record_publications_deny_direct ON public.platform_record_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY governed_catalogue_entry_fields_deny_direct ON public.governed_catalogue_entry_fields
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY governed_webhook_retention_fields_deny_direct ON public.governed_webhook_retention_fields
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY governed_job_retention_fields_deny_direct ON public.governed_job_retention_fields
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY governed_callback_account_drafts_deny_direct ON public.governed_callback_account_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY governed_callback_account_publications_deny_direct ON public.governed_callback_account_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY governed_callback_account_schools_deny_direct ON public.governed_callback_account_schools
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY school_record_drafts_deny_direct ON public.school_record_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY school_governed_record_publications_deny_direct ON public.school_governed_record_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY governed_evidence_hold_fields_deny_direct ON public.governed_evidence_hold_fields
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY governed_exam_result_fields_deny_direct ON public.governed_exam_result_fields
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.platform_record_drafts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.platform_record_publications FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.governed_catalogue_entry_fields FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.governed_webhook_retention_fields FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.governed_job_retention_fields FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.governed_callback_account_drafts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.governed_callback_account_publications FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.governed_callback_account_schools FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.school_record_drafts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.school_governed_record_publications FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.governed_evidence_hold_fields FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.governed_exam_result_fields FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT ON public.platform_record_drafts TO service_role;
GRANT SELECT, INSERT ON public.platform_record_publications TO service_role;
GRANT SELECT, INSERT ON public.governed_catalogue_entry_fields TO service_role;
GRANT SELECT, INSERT ON public.governed_webhook_retention_fields TO service_role;
GRANT SELECT, INSERT ON public.governed_job_retention_fields TO service_role;
GRANT SELECT, INSERT ON public.governed_callback_account_drafts TO service_role;
GRANT SELECT, INSERT ON public.governed_callback_account_publications TO service_role;
GRANT SELECT, INSERT ON public.governed_callback_account_schools TO service_role;
GRANT SELECT, INSERT ON public.school_record_drafts TO service_role;
GRANT SELECT, INSERT ON public.school_governed_record_publications TO service_role;
GRANT SELECT, INSERT ON public.governed_evidence_hold_fields TO service_role;
GRANT SELECT, INSERT ON public.governed_exam_result_fields TO service_role;

COMMIT;
