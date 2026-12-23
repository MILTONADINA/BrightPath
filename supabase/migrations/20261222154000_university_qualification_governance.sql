-- Q5 / A1-A4: new governed histories only. No legacy records are moved or rewritten.
-- Forward recovery: withdraw the qualification routes. Policies and facts are
-- history and stay.
BEGIN;
CREATE TABLE public.university_qualification_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('staff_research_qualification','supervisor_conflict','lecturer_qualification','delivery_provider','achievement','prerequisite_waiver')),
  programme_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  supersedes_id uuid,
  codes text[] NOT NULL CHECK (cardinality(codes) BETWEEN 1 AND 100),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz NOT NULL CHECK (effective_to > effective_from),
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  evidence jsonb NOT NULL CHECK (jsonb_typeof(evidence) = 'array' AND jsonb_array_length(evidence) BETWEEN 1 AND 100),
  actor_id uuid NOT NULL,
  intent_id varchar(128) NOT NULL CHECK (length(intent_id) > 0),
  request text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_qualification_policy_version UNIQUE (tenant_id,organization_id,family,programme_id,version),
  CONSTRAINT uq_qualification_policy_intent UNIQUE (tenant_id,organization_id,intent_id),
  CONSTRAINT uq_qualification_policy_scope UNIQUE (tenant_id,organization_id,family,programme_id,id),
  FOREIGN KEY (tenant_id,organization_id) REFERENCES public.organizations(tenant_id,id),
  FOREIGN KEY (tenant_id,organization_id,family,programme_id,supersedes_id)
    REFERENCES public.university_qualification_policies(tenant_id,organization_id,family,programme_id,id),
  CHECK ((version = 1) = (supersedes_id IS NULL))
);
CREATE TABLE public.university_qualification_facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('staff_research_qualification','supervisor_conflict','lecturer_qualification','delivery_provider','achievement','prerequisite_waiver')),
  programme_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  subject_person_id uuid NOT NULL,
  criterion text NOT NULL CHECK (length(btrim(criterion)) BETWEEN 1 AND 128),
  purpose text NOT NULL CHECK (purpose IN ('supervision','examination','academic')),
  related_person_id uuid,
  version integer NOT NULL CHECK (version > 0),
  supersedes_id uuid,
  policy_id uuid NOT NULL,
  declaration_id uuid,
  state text NOT NULL CHECK (state IN ('accepted','rejected','revoked','declared','clear','conflict')),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz NOT NULL CHECK (effective_to > effective_from),
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  evidence jsonb NOT NULL CHECK (jsonb_typeof(evidence) = 'array' AND jsonb_array_length(evidence) BETWEEN 1 AND 100),
  details jsonb NOT NULL CHECK (jsonb_typeof(details) = 'object'),
  actor_id uuid NOT NULL,
  intent_id varchar(128) NOT NULL CHECK (length(intent_id) > 0),
  request text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_qualification_fact_version UNIQUE NULLS NOT DISTINCT (tenant_id,organization_id,family,programme_id,subject_id,criterion,purpose,related_person_id,version),
  CONSTRAINT uq_qualification_fact_intent UNIQUE (tenant_id,organization_id,intent_id),
  CONSTRAINT uq_qualification_fact_scope UNIQUE (tenant_id,organization_id,id),
  FOREIGN KEY (tenant_id,organization_id) REFERENCES public.organizations(tenant_id,id),
  FOREIGN KEY (tenant_id,organization_id,family,programme_id,policy_id)
    REFERENCES public.university_qualification_policies(tenant_id,organization_id,family,programme_id,id),
  FOREIGN KEY (tenant_id,organization_id,supersedes_id)
    REFERENCES public.university_qualification_facts(tenant_id,organization_id,id),
  FOREIGN KEY (tenant_id,organization_id,declaration_id)
    REFERENCES public.university_qualification_facts(tenant_id,organization_id,id),
  CHECK ((version = 1) = (supersedes_id IS NULL)),
  CHECK (state NOT IN ('clear','conflict') OR (declaration_id IS NOT NULL AND supersedes_id = declaration_id)),
  CHECK ((state = 'declared' AND family = 'supervisor_conflict' AND actor_id = subject_person_id)
      OR (state <> 'declared' AND actor_id <> subject_person_id)),
  CHECK ((family = 'supervisor_conflict' AND related_person_id IS NOT NULL AND purpose IN ('supervision','examination') AND state IN ('declared','clear','conflict','revoked'))
      OR (family <> 'supervisor_conflict' AND purpose = 'academic' AND related_person_id IS NULL AND declaration_id IS NULL AND state IN ('accepted','rejected','revoked')))
);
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
DECLARE prior record; declaration record;
BEGIN
  IF TG_TABLE_NAME = 'university_qualification_facts' THEN
   IF NEW.state IN ('clear','conflict') THEN
    SELECT * INTO declaration FROM public.university_qualification_facts WHERE id = NEW.declaration_id;
    IF declaration.state IS DISTINCT FROM 'declared' OR declaration.tenant_id <> NEW.tenant_id
      OR declaration.organization_id <> NEW.organization_id OR declaration.family <> NEW.family
      OR declaration.programme_id <> NEW.programme_id OR declaration.subject_id <> NEW.subject_id
      OR declaration.criterion <> NEW.criterion OR declaration.purpose <> NEW.purpose
      OR declaration.related_person_id IS DISTINCT FROM NEW.related_person_id
      OR NEW.effective_from < declaration.effective_from OR NEW.effective_to > declaration.effective_to THEN
      RAISE EXCEPTION 'QUALIFICATION_DECLARATION_REQUIRED' USING ERRCODE = '23514';
    END IF;
    IF NEW.state = 'clear' AND (declaration.details->>'disclosure' IS DISTINCT FROM 'clear'
      OR (NEW.purpose = 'examination' AND declaration.details->>'acceptance' IS DISTINCT FROM 'accepted')) THEN
      RAISE EXCEPTION 'QUALIFICATION_CONFLICT_NOT_CLEARED' USING ERRCODE = '23514';
    END IF;
   END IF;
  END IF;
  IF NEW.supersedes_id IS NOT NULL THEN
    IF TG_TABLE_NAME = 'university_qualification_policies' THEN
      SELECT * INTO prior FROM public.university_qualification_policies WHERE id = NEW.supersedes_id;
    ELSE
      SELECT * INTO prior FROM public.university_qualification_facts WHERE id = NEW.supersedes_id;
      IF prior.subject_id IS DISTINCT FROM NEW.subject_id OR prior.subject_person_id IS DISTINCT FROM NEW.subject_person_id
        OR prior.criterion IS DISTINCT FROM NEW.criterion OR prior.purpose IS DISTINCT FROM NEW.purpose
        OR prior.related_person_id IS DISTINCT FROM NEW.related_person_id THEN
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
