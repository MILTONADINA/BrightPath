-- Feature 03 FR-011..FR-016 (J098): versioned, append-only learner records and
-- the student-achievement content. Additive only: no existing table or row is
-- altered, rewritten or imported.
--
-- Forward recovery: the tables are new and nothing else depends on them. To
-- withdraw the change, stop admitting the routes and ship a later forward
-- migration; recorded history is not deleted or edited.

CREATE TABLE IF NOT EXISTS public.learner_record_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  family text NOT NULL CHECK (family IN
    ('student-achievement', 'student-certificate', 'sports-team-membership')),
  record_id uuid NOT NULL,
  -- No foreign key to students: history outlives the learner row, and the
  -- guard below proves tenant and school at insert time.
  student_id uuid NOT NULL,
  record_version integer NOT NULL CHECK (record_version >= 1),
  action text NOT NULL CHECK (action IN ('SET', 'REVOKE')),
  reason varchar(500),
  drafted_by uuid NOT NULL,
  drafted_at timestamptz NOT NULL DEFAULT now(),
  intent_id uuid NOT NULL,
  intent_digest text NOT NULL CHECK (length(intent_digest) = 64),
  CONSTRAINT learner_record_versions_reason_chk CHECK (
    (record_version = 1 AND action = 'SET')
    OR (reason IS NOT NULL AND length(btrim(reason)) > 0)),
  CONSTRAINT learner_record_versions_number_key
    UNIQUE (tenant_id, record_id, record_version),
  CONSTRAINT learner_record_versions_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_learner_record_versions_learner
  ON public.learner_record_versions
  (tenant_id, organization_id, family, student_id);

CREATE TABLE IF NOT EXISTS public.learner_record_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  version_id uuid NOT NULL REFERENCES public.learner_record_versions(id),
  published_by uuid NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  intent_id uuid NOT NULL,
  intent_digest text NOT NULL CHECK (length(intent_digest) = 64),
  CONSTRAINT learner_record_publications_version_key UNIQUE (version_id),
  CONSTRAINT learner_record_publications_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.learner_achievement_details (
  version_id uuid PRIMARY KEY REFERENCES public.learner_record_versions(id),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  achievement_type varchar(100) NOT NULL CHECK (length(btrim(achievement_type)) > 0),
  title varchar(255) NOT NULL CHECK (length(btrim(title)) > 0),
  description varchar(2000),
  achievement_date date NOT NULL,
  academic_year_id uuid,
  term_id uuid,
  award_name varchar(255),
  competition_level varchar(50),
  finishing_position varchar(50)
);

-- A version belongs to a learner of exactly its tenant and school.
CREATE OR REPLACE FUNCTION public.learner_record_version_scope_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = NEW.student_id AND s.tenant_id = NEW.tenant_id
      AND s.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'LEARNER_RECORD.SCOPE.MISMATCH';
  END IF;
  RETURN NEW;
END $$;

-- Publication: same scope as the version, a second person, and newer than any
-- published version of the record.
CREATE OR REPLACE FUNCTION public.learner_record_publication_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v public.learner_record_versions%ROWTYPE;
BEGIN
  SELECT * INTO v FROM public.learner_record_versions WHERE id = NEW.version_id;
  IF NOT FOUND OR v.tenant_id <> NEW.tenant_id
     OR v.organization_id <> NEW.organization_id THEN
    RAISE EXCEPTION 'LEARNER_RECORD.SCOPE.MISMATCH';
  END IF;
  IF v.drafted_by = NEW.published_by THEN
    RAISE EXCEPTION 'LEARNER_RECORD.PUBLISH.SELF';
  END IF;
  -- Serialises concurrent publications of one record.
  PERFORM pg_advisory_xact_lock(hashtextextended(v.record_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM public.learner_record_publications p
    JOIN public.learner_record_versions o ON o.id = p.version_id
    WHERE o.tenant_id = v.tenant_id AND o.record_id = v.record_id
      AND o.record_version >= v.record_version
  ) THEN
    RAISE EXCEPTION 'LEARNER_RECORD.VERSION.STALE';
  END IF;
  RETURN NEW;
END $$;

-- Detail rows carry the scope of their version.
CREATE OR REPLACE FUNCTION public.learner_record_detail_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.learner_record_versions v
    WHERE v.id = NEW.version_id AND v.tenant_id = NEW.tenant_id
      AND v.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'LEARNER_RECORD.SCOPE.MISMATCH';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.learner_record_append_only_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'LEARNER_RECORD.APPEND_ONLY';
END $$;

CREATE TRIGGER learner_record_versions_scope
  BEFORE INSERT ON public.learner_record_versions
  FOR EACH ROW EXECUTE FUNCTION public.learner_record_version_scope_guard();
CREATE TRIGGER learner_record_publications_guard
  BEFORE INSERT ON public.learner_record_publications
  FOR EACH ROW EXECUTE FUNCTION public.learner_record_publication_guard();
CREATE TRIGGER learner_achievement_details_scope
  BEFORE INSERT ON public.learner_achievement_details
  FOR EACH ROW EXECUTE FUNCTION public.learner_record_detail_guard();

CREATE TRIGGER learner_record_versions_append_only
  BEFORE UPDATE OR DELETE ON public.learner_record_versions
  FOR EACH ROW EXECUTE FUNCTION public.learner_record_append_only_guard();
CREATE TRIGGER learner_record_versions_no_truncate
  BEFORE TRUNCATE ON public.learner_record_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.learner_record_append_only_guard();
CREATE TRIGGER learner_record_publications_append_only
  BEFORE UPDATE OR DELETE ON public.learner_record_publications
  FOR EACH ROW EXECUTE FUNCTION public.learner_record_append_only_guard();
CREATE TRIGGER learner_record_publications_no_truncate
  BEFORE TRUNCATE ON public.learner_record_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.learner_record_append_only_guard();
CREATE TRIGGER learner_achievement_details_append_only
  BEFORE UPDATE OR DELETE ON public.learner_achievement_details
  FOR EACH ROW EXECUTE FUNCTION public.learner_record_append_only_guard();
CREATE TRIGGER learner_achievement_details_no_truncate
  BEFORE TRUNCATE ON public.learner_achievement_details
  FOR EACH STATEMENT EXECUTE FUNCTION public.learner_record_append_only_guard();

ALTER TABLE public.learner_record_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learner_record_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learner_achievement_details ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learner_record_versions, public.learner_record_publications,
  public.learner_achievement_details
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.learner_record_versions,
  public.learner_record_publications, public.learner_achievement_details
  TO service_role;

-- Only the backend role; every client role stays without a policy or a grant.
CREATE POLICY learner_record_versions_service_only
  ON public.learner_record_versions TO service_role
  USING (true) WITH CHECK (true);
CREATE POLICY learner_record_publications_service_only
  ON public.learner_record_publications TO service_role
  USING (true) WITH CHECK (true);
CREATE POLICY learner_achievement_details_service_only
  ON public.learner_achievement_details TO service_role
  USING (true) WITH CHECK (true);
