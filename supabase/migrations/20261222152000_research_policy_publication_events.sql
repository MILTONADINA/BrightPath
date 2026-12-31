-- Feature 77 FR-014/018/020/022; standing answers A1-A4.
-- Only new objects. Original policy rows remain immutable historical inputs.
-- programme_id is the academic_programs record (owner, 2026-12-22); its school
-- is the school of its department's faculty.
-- Forward recovery: withdraw the publication routes. The events are history and stay.
BEGIN;
CREATE TABLE public.research_policy_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE NO ACTION,
  organization_id uuid NOT NULL,
  programme_id uuid NOT NULL REFERENCES public.academic_programs(id) ON DELETE NO ACTION,
  family text NOT NULL CHECK (family IN ('decision_vocabularies','examiner_rules','supervision_rules','capstone_rules')),
  revision integer NOT NULL CHECK (revision > 0),
  transition text NOT NULL CHECK (transition IN ('draft','publish','withdraw')),
  previous_id uuid,
  draft_id uuid,
  actor_id uuid NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 4000),
  -- The policy values, typed. Each family fills its own columns only.
  labels text[] NOT NULL DEFAULT '{}',
  external_examiner_required boolean,
  viva_required boolean,
  qualifications text[] NOT NULL DEFAULT '{}',
  capacity integer CHECK (capacity >= 0),
  co_supervisor_allowed boolean,
  requires_proposal_review boolean,
  composition text,
  conflict text,
  continuity text,
  appeal text,
  classification text CHECK (classification IN ('capstone','non_capstone')),
  rationale text,
  duration_days integer CHECK (duration_days > 0),
  examiner_requirement text CHECK (examiner_requirement IN ('external','internal','none')),
  required_authorities text[] NOT NULL DEFAULT '{}',
  award_includes_assessment boolean,
  -- A repeat of an intent is accepted only with the same request.
  request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT research_policy_events_window CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT research_policy_events_draft CHECK ((transition = 'publish') = (draft_id IS NOT NULL)),
  CONSTRAINT research_policy_events_withdraw CHECK (transition <> 'withdraw' OR previous_id IS NOT NULL),
  CONSTRAINT research_policy_events_values CHECK (CASE family
    WHEN 'decision_vocabularies' THEN cardinality(labels) > 0
    WHEN 'examiner_rules' THEN num_nulls(external_examiner_required, viva_required) = 0
    WHEN 'supervision_rules' THEN cardinality(qualifications) > 0
      AND num_nulls(capacity, co_supervisor_allowed, requires_proposal_review,
        composition, conflict, continuity, appeal) = 0
    ELSE classification IS NOT NULL AND CASE classification
      WHEN 'non_capstone' THEN rationale IS NOT NULL
      ELSE num_nulls(duration_days, examiner_requirement, award_includes_assessment) = 0
    END
  END),
  CONSTRAINT research_policy_events_tenant_id UNIQUE (tenant_id, id),
  CONSTRAINT research_policy_events_school FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_policy_events_scope UNIQUE (tenant_id, organization_id, programme_id, family, id),
  CONSTRAINT research_policy_events_revision UNIQUE (tenant_id, organization_id, programme_id, family, revision),
  CONSTRAINT research_policy_events_intent UNIQUE (tenant_id, organization_id, programme_id, family, intent_id),
  CONSTRAINT research_policy_events_previous FOREIGN KEY (tenant_id, organization_id, programme_id, family, previous_id)
    REFERENCES public.research_policy_events(tenant_id, organization_id, programme_id, family, id),
  CONSTRAINT research_policy_events_source FOREIGN KEY (tenant_id, organization_id, programme_id, family, draft_id)
    REFERENCES public.research_policy_events(tenant_id, organization_id, programme_id, family, id)
);
CREATE INDEX research_policy_events_current ON public.research_policy_events
  (tenant_id, organization_id, programme_id, family, revision DESC) WHERE transition <> 'draft';
ALTER TABLE public.research_policy_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.research_policy_events FROM anon, authenticated;
GRANT SELECT, INSERT ON public.research_policy_events TO service_role;
CREATE POLICY research_policy_events_deny_direct ON public.research_policy_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE FUNCTION public.guard_research_policy_event() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public AS $$
DECLARE source public.research_policy_events;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'RESEARCH.POLICY.APPEND_ONLY';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.academic_programs p
    JOIN public.academic_departments d ON d.id = p.department_id AND d.tenant_id = p.tenant_id
    JOIN public.faculties f ON f.id = d.faculty_id AND f.tenant_id = d.tenant_id
    WHERE p.id = NEW.programme_id AND p.tenant_id = NEW.tenant_id
      AND f.organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'RESEARCH.POLICY.PROGRAMME_SCOPE';
  END IF;
  IF NEW.transition = 'publish' THEN
    SELECT * INTO source FROM public.research_policy_events WHERE id = NEW.draft_id;
    IF source.transition IS DISTINCT FROM 'draft' OR source.actor_id = NEW.actor_id
      OR ROW(source.labels, source.external_examiner_required, source.viva_required,
          source.qualifications, source.capacity, source.co_supervisor_allowed,
          source.requires_proposal_review, source.composition, source.conflict,
          source.continuity, source.appeal, source.classification, source.rationale,
          source.duration_days, source.examiner_requirement, source.required_authorities,
          source.award_includes_assessment)
        IS DISTINCT FROM ROW(NEW.labels, NEW.external_examiner_required, NEW.viva_required,
          NEW.qualifications, NEW.capacity, NEW.co_supervisor_allowed,
          NEW.requires_proposal_review, NEW.composition, NEW.conflict,
          NEW.continuity, NEW.appeal, NEW.classification, NEW.rationale,
          NEW.duration_days, NEW.examiner_requirement, NEW.required_authorities,
          NEW.award_includes_assessment)
      OR source.previous_id IS DISTINCT FROM NEW.previous_id
      OR source.valid_from IS DISTINCT FROM NEW.valid_from
      OR source.valid_to IS DISTINCT FROM NEW.valid_to THEN
      RAISE EXCEPTION 'RESEARCH.POLICY.REVIEW_REQUIRED';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER research_policy_events_guard BEFORE INSERT OR UPDATE OR DELETE
  ON public.research_policy_events FOR EACH ROW EXECUTE FUNCTION public.guard_research_policy_event();

CREATE TABLE public.research_policy_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE NO ACTION,
  event_id uuid NOT NULL,
  position integer NOT NULL CHECK (position BETWEEN 0 AND 99),
  reference text NOT NULL CHECK (length(btrim(reference)) BETWEEN 1 AND 4000),
  provenance text NOT NULL CHECK (length(btrim(provenance)) BETWEEN 1 AND 4000),
  CONSTRAINT research_policy_evidence_position UNIQUE (tenant_id, event_id, position),
  CONSTRAINT research_policy_evidence_event FOREIGN KEY (tenant_id, event_id)
    REFERENCES public.research_policy_events(tenant_id, id) ON DELETE NO ACTION
);
ALTER TABLE public.research_policy_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.research_policy_evidence FROM anon, authenticated;
GRANT SELECT, INSERT ON public.research_policy_evidence TO service_role;
CREATE POLICY research_policy_evidence_deny_direct ON public.research_policy_evidence
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE FUNCTION public.guard_research_policy_evidence() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public AS $$
BEGIN
  RAISE EXCEPTION 'RESEARCH.POLICY.APPEND_ONLY';
END;
$$;
CREATE TRIGGER research_policy_evidence_guard BEFORE UPDATE OR DELETE
  ON public.research_policy_evidence FOR EACH ROW EXECUTE FUNCTION public.guard_research_policy_evidence();

-- Every event carries evidence; checked when the writing transaction commits.
CREATE FUNCTION public.require_research_policy_evidence() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.research_policy_evidence e
    WHERE e.tenant_id = NEW.tenant_id AND e.event_id = NEW.id) THEN
    RAISE EXCEPTION 'RESEARCH.POLICY.EVIDENCE_REQUIRED';
  END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER research_policy_events_evidence AFTER INSERT
  ON public.research_policy_events DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.require_research_policy_evidence();
COMMIT;
