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
  -- One reference and its provenance per position.
  evidence_references text[] NOT NULL CHECK (cardinality(evidence_references) BETWEEN 1 AND 100),
  evidence_provenances text[] NOT NULL,
  -- The policy values, typed per family.
  labels text[] NOT NULL DEFAULT '{}',
  external_examiner_required boolean,
  viva_required boolean,
  qualifications text[] NOT NULL DEFAULT '{}',
  capacity integer CHECK (capacity >= 0),
  co_supervisor_allowed boolean,
  requires_proposal_review boolean,
  composition text,
  conflict_rule text,
  continuity text,
  appeal text,
  classification text CHECK (classification IN ('capstone','non_capstone')),
  rationale text,
  duration_days integer CHECK (duration_days >= 1),
  examiner_requirement text CHECK (examiner_requirement IN ('external','internal','none')),
  required_authorities text[] NOT NULL DEFAULT '{}',
  award_includes_assessment boolean,
  -- SHA-256 of the canonical request; a replayed intent must match it.
  request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT research_policy_events_evidence CHECK (cardinality(evidence_provenances) = cardinality(evidence_references)),
  CONSTRAINT research_policy_events_values CHECK (
    (family = 'decision_vocabularies' AND cardinality(labels) >= 1)
    OR (family = 'examiner_rules' AND external_examiner_required IS NOT NULL AND viva_required IS NOT NULL)
    OR (family = 'supervision_rules' AND cardinality(qualifications) >= 1 AND capacity IS NOT NULL
      AND co_supervisor_allowed IS NOT NULL AND requires_proposal_review IS NOT NULL
      AND composition IS NOT NULL AND conflict_rule IS NOT NULL AND continuity IS NOT NULL AND appeal IS NOT NULL)
    OR (family = 'capstone_rules' AND classification IS NOT NULL AND (
      (classification = 'non_capstone' AND rationale IS NOT NULL)
      OR (classification = 'capstone' AND duration_days IS NOT NULL
        AND examiner_requirement IS NOT NULL AND award_includes_assessment IS NOT NULL)))
  ),
  CONSTRAINT research_policy_events_window CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT research_policy_events_draft CHECK ((transition = 'publish') = (draft_id IS NOT NULL)),
  CONSTRAINT research_policy_events_withdraw CHECK (transition <> 'withdraw' OR previous_id IS NOT NULL),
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
      OR ROW(source.labels, source.external_examiner_required, source.viva_required, source.qualifications,
          source.capacity, source.co_supervisor_allowed, source.requires_proposal_review, source.composition,
          source.conflict_rule, source.continuity, source.appeal, source.classification, source.rationale,
          source.duration_days, source.examiner_requirement, source.required_authorities,
          source.award_includes_assessment)
        IS DISTINCT FROM ROW(NEW.labels, NEW.external_examiner_required, NEW.viva_required, NEW.qualifications,
          NEW.capacity, NEW.co_supervisor_allowed, NEW.requires_proposal_review, NEW.composition,
          NEW.conflict_rule, NEW.continuity, NEW.appeal, NEW.classification, NEW.rationale,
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
CREATE TRIGGER research_policy_events_no_truncate BEFORE TRUNCATE
  ON public.research_policy_events FOR EACH STATEMENT EXECUTE FUNCTION public.guard_research_policy_event();

-- FR-033: pending qualifications are not eligibility facts. Approval inserts
-- the effective row with this id, retaining the original draft unchanged.
CREATE TABLE public.research_qualification_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  staff_id uuid NOT NULL REFERENCES public.staff(id),
  drafted_by uuid NOT NULL,
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 100),
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id, id),
  CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT research_qualification_drafts_scope_key UNIQUE
    (tenant_id, organization_id, staff_id, code, valid_from)
);
ALTER TABLE public.research_qualification_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.research_qualification_drafts FROM PUBLIC, anon, authenticated;
CREATE POLICY research_qualification_drafts_deny_direct ON public.research_qualification_drafts
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
GRANT SELECT, INSERT ON public.research_qualification_drafts TO service_role;
COMMIT;
