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
  evidence jsonb NOT NULL CHECK (jsonb_typeof(evidence) = 'array' AND jsonb_array_length(evidence) BETWEEN 1 AND 100),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  request jsonb NOT NULL CHECK (jsonb_typeof(request) = 'object'),
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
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
      OR source.payload IS DISTINCT FROM NEW.payload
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
COMMIT;
