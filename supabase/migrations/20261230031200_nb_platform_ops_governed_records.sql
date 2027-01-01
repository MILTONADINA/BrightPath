-- Feature 55 GR-06/07. Additive; correct by supersession.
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

-- Feature 62 owns school_record_publications; its version FK excludes file holds.
-- school_record_drafts and school_hold_publications: TENANT_SCHOOL, feature 55.
CREATE TABLE public.school_record_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ordinal bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  tenant_id uuid NOT NULL, organization_id uuid NOT NULL, family text NOT NULL, subject text NOT NULL,
  target_id uuid NOT NULL, expires_at timestamptz NOT NULL,
  FOREIGN KEY (target_id, tenant_id, organization_id) REFERENCES public.file_objects(id, tenant_id, organization_id),
  CHECK (family='evidence-holds' AND subject=target_id::text),
  reason varchar(200) NOT NULL CHECK (btrim(reason) <> ''),
  author uuid NOT NULL, intent_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tenant_id, organization_id, family, author, intent_id),
  UNIQUE (tenant_id, organization_id, family, id, author)
);
CREATE INDEX school_record_latest ON public.school_record_drafts (tenant_id, organization_id, family, subject, ordinal DESC);
CREATE INDEX school_record_page ON public.school_record_drafts (tenant_id, organization_id, family, ordinal DESC);
CREATE TABLE public.school_hold_publications (
  draft_id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL, organization_id uuid NOT NULL, family text NOT NULL, author uuid NOT NULL, actor uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('PUBLISHED','WITHDRAWN')),
  CHECK ((actor = author) = (decision = 'WITHDRAWN')),
  intent_id uuid NOT NULL, decided_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tenant_id, organization_id, family, actor, intent_id),
  FOREIGN KEY (tenant_id, organization_id, family, draft_id, author) REFERENCES public.school_record_drafts (tenant_id, organization_id, family, id, author)
);

-- platform_record_drafts and platform_record_publications: CONTROL_PLANE, feature 55.
CREATE TABLE public.platform_record_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ordinal bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
   family text NOT NULL, subject text NOT NULL,
  first_days integer NOT NULL CHECK (first_days > 0),
  second_days integer NOT NULL CHECK (second_days > 0),
  CHECK ((family='webhook-retention' AND subject='default') OR (family='job-retention' AND subject ~ '^[a-z][a-z0-9_.:-]{0,31}$')),
  reason varchar(200) NOT NULL CHECK (btrim(reason) <> ''),
  author uuid NOT NULL, intent_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE ( family, author, intent_id),
  UNIQUE ( family, id, author)
);
CREATE INDEX platform_record_latest ON public.platform_record_drafts ( family, subject, ordinal DESC);
CREATE INDEX platform_record_page ON public.platform_record_drafts ( family, ordinal DESC);
CREATE TABLE public.platform_record_publications (
  draft_id uuid PRIMARY KEY,
   family text NOT NULL, author uuid NOT NULL, actor uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('PUBLISHED','WITHDRAWN')),
  CHECK ((actor = author) = (decision = 'WITHDRAWN')),
  intent_id uuid NOT NULL, decided_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE ( family, actor, intent_id),
  FOREIGN KEY ( family, draft_id, author) REFERENCES public.platform_record_drafts ( family, id, author)
);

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
CREATE TRIGGER school_hold_publications_append_only
  BEFORE UPDATE OR DELETE ON public.school_hold_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER school_hold_publications_no_truncate
  BEFORE TRUNCATE ON public.school_hold_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();

ALTER TABLE public.platform_record_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_record_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_record_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_hold_publications ENABLE ROW LEVEL SECURITY;

CREATE POLICY platform_record_drafts_deny_direct ON public.platform_record_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY platform_record_publications_deny_direct ON public.platform_record_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY school_record_drafts_deny_direct ON public.school_record_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY school_hold_publications_deny_direct ON public.school_hold_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.platform_record_drafts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.platform_record_publications FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.school_record_drafts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.school_hold_publications FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT ON public.platform_record_drafts TO service_role;
GRANT SELECT, INSERT ON public.platform_record_publications TO service_role;
GRANT SELECT, INSERT ON public.school_record_drafts TO service_role;
GRANT SELECT, INSERT ON public.school_hold_publications TO service_role;

COMMIT;
