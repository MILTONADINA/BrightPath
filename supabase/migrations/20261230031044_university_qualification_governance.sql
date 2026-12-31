-- Feature 88 qualification records (J150, J151, J155, J156): school-scoped,
-- append-only histories in typed columns. No legacy record is moved or rewritten.
--   university_qualification_policies  SCHOOL
--   university_qualification_facts     SCHOOL
-- Forward recovery: withdraw the qualification routes. Policies and facts are
-- history and stay.
BEGIN;
CREATE TABLE public.university_qualification_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('lecturer_qualification','delivery_provider','achievement','prerequisite_waiver')),
  programme_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  supersedes_id uuid,
  codes text[] NOT NULL CHECK (cardinality(codes) BETWEEN 1 AND 100),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz NOT NULL CHECK (effective_to > effective_from),
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  evidence_references text[] NOT NULL CHECK (cardinality(evidence_references) BETWEEN 1 AND 100),
  actor_id uuid NOT NULL,
  intent_id varchar(128) NOT NULL CHECK (length(intent_id) > 0),
  request text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_qualification_policy_version UNIQUE (tenant_id,organization_id,family,programme_id,version),
  CONSTRAINT uq_qualification_policy_intent UNIQUE (tenant_id,organization_id,intent_id),
  CONSTRAINT uq_qualification_policy_scope UNIQUE (tenant_id,organization_id,family,programme_id,id),
  FOREIGN KEY (tenant_id,organization_id) REFERENCES public.organizations(tenant_id,id),
  FOREIGN KEY (tenant_id,programme_id) REFERENCES public.academic_programs(tenant_id,id),
  FOREIGN KEY (tenant_id,organization_id,family,programme_id,supersedes_id)
    REFERENCES public.university_qualification_policies(tenant_id,organization_id,family,programme_id,id),
  CHECK ((version = 1) = (supersedes_id IS NULL))
);
CREATE TABLE public.university_qualification_facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('lecturer_qualification','delivery_provider','achievement','prerequisite_waiver')),
  programme_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  subject_person_id uuid NOT NULL,
  criterion text NOT NULL CHECK (length(btrim(criterion)) BETWEEN 1 AND 128),
  version integer NOT NULL CHECK (version > 0),
  supersedes_id uuid,
  policy_id uuid NOT NULL,
  state text NOT NULL CHECK (state IN ('accepted','rejected','revoked')),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz NOT NULL CHECK (effective_to > effective_from),
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  evidence_references text[] NOT NULL CHECK (cardinality(evidence_references) BETWEEN 1 AND 100),
  -- achievement provenance (J155)
  source_kind text CHECK (source_kind IN ('published_result','transfer','equivalency')),
  source_id text CHECK (length(btrim(source_id)) BETWEEN 1 AND 128),
  source_version integer CHECK (source_version > 0),
  passed boolean,
  transfer_corrected boolean,
  grade_state text CHECK (grade_state IN ('published','unpublished')),
  -- waiver (J156)
  rule_version integer CHECK (rule_version > 0),
  -- The course whose rule is waived: one history per course; '' elsewhere.
  rule_course_key text NOT NULL DEFAULT '',
  evidence_id uuid,
  actor_id uuid NOT NULL,
  intent_id varchar(128) NOT NULL CHECK (length(intent_id) > 0),
  request text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_qualification_fact_version UNIQUE (tenant_id,organization_id,family,programme_id,subject_id,criterion,rule_course_key,version),
  CONSTRAINT uq_qualification_fact_intent UNIQUE (tenant_id,organization_id,intent_id),
  CONSTRAINT uq_qualification_fact_scope UNIQUE (tenant_id,organization_id,id),
  FOREIGN KEY (tenant_id,organization_id) REFERENCES public.organizations(tenant_id,id),
  FOREIGN KEY (tenant_id,organization_id,family,programme_id,policy_id)
    REFERENCES public.university_qualification_policies(tenant_id,organization_id,family,programme_id,id),
  FOREIGN KEY (tenant_id,organization_id,supersedes_id)
    REFERENCES public.university_qualification_facts(tenant_id,organization_id,id),
  FOREIGN KEY (tenant_id,organization_id,evidence_id)
    REFERENCES public.university_qualification_facts(tenant_id,organization_id,id),
  CHECK ((version = 1) = (supersedes_id IS NULL)),
  CHECK (actor_id <> subject_person_id),
  CHECK (num_nonnulls(source_kind,source_id,source_version,passed,transfer_corrected,grade_state)
    = CASE WHEN family = 'achievement' THEN 6 ELSE 0 END),
  CHECK (num_nonnulls(rule_version,evidence_id) = CASE WHEN family = 'prerequisite_waiver' THEN 2 ELSE 0 END),
  CHECK ((family = 'prerequisite_waiver') = (length(btrim(rule_course_key)) > 0)),
  CHECK (family <> 'achievement' OR state <> 'accepted' OR (grade_state = 'published' AND NOT transfer_corrected))
);
CREATE INDEX idx_qualification_facts_subject
  ON public.university_qualification_facts (tenant_id,organization_id,family,subject_id);
CREATE FUNCTION public.qualification_history_immutable() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  RAISE EXCEPTION 'QUALIFICATION_HISTORY_IMMUTABLE' USING ERRCODE = '23514';
END $$;
CREATE TRIGGER qualification_policy_no_mutation BEFORE UPDATE OR DELETE OR TRUNCATE ON public.university_qualification_policies
FOR EACH STATEMENT EXECUTE FUNCTION public.qualification_history_immutable();
CREATE TRIGGER qualification_fact_no_mutation BEFORE UPDATE OR DELETE OR TRUNCATE ON public.university_qualification_facts
FOR EACH STATEMENT EXECUTE FUNCTION public.qualification_history_immutable();
CREATE FUNCTION public.qualification_history_lineage() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE prior record;
BEGIN
  IF NEW.supersedes_id IS NOT NULL THEN
    IF TG_TABLE_NAME = 'university_qualification_policies' THEN
      SELECT * INTO prior FROM public.university_qualification_policies WHERE id = NEW.supersedes_id;
    ELSE
      SELECT * INTO prior FROM public.university_qualification_facts WHERE id = NEW.supersedes_id;
      IF prior.subject_id IS DISTINCT FROM NEW.subject_id OR prior.criterion IS DISTINCT FROM NEW.criterion
        OR prior.rule_course_key IS DISTINCT FROM NEW.rule_course_key
        OR prior.subject_person_id IS DISTINCT FROM NEW.subject_person_id THEN
        RAISE EXCEPTION 'QUALIFICATION_LINEAGE_CONFLICT' USING ERRCODE = '23514';
      END IF;
    END IF;
    IF prior.version IS NULL OR NEW.version <> prior.version + 1 OR prior.tenant_id <> NEW.tenant_id
      OR prior.organization_id <> NEW.organization_id OR prior.family <> NEW.family OR prior.programme_id <> NEW.programme_id THEN
      RAISE EXCEPTION 'QUALIFICATION_LINEAGE_CONFLICT' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER qualification_policy_lineage BEFORE INSERT ON public.university_qualification_policies
FOR EACH ROW EXECUTE FUNCTION public.qualification_history_lineage();
CREATE TRIGGER qualification_fact_lineage BEFORE INSERT ON public.university_qualification_facts
FOR EACH ROW EXECUTE FUNCTION public.qualification_history_lineage();
ALTER TABLE public.university_qualification_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.university_qualification_facts ENABLE ROW LEVEL SECURITY;
CREATE POLICY university_qualification_policies_deny_direct
  ON public.university_qualification_policies FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY university_qualification_facts_deny_direct
  ON public.university_qualification_facts FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.university_qualification_policies, public.university_qualification_facts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.university_qualification_policies, public.university_qualification_facts TO service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.university_qualification_policies, public.university_qualification_facts FROM service_role;
REVOKE ALL ON FUNCTION public.qualification_history_immutable(), public.qualification_history_lineage() FROM PUBLIC, anon, authenticated;
COMMIT;
