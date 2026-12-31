-- J152/J153/J154/J157/J158/J159. Additive lifecycle; no legacy data is rewritten.
-- Values in the six existing tables are publication projections. Consumers must
-- also resolve this ledger before evaluating new work; historical bindings stay exact.
-- Forward recovery: withdraw the policy lifecycle routes. The ledger is history and stays.
BEGIN;
CREATE TABLE public.tertiary_policy_facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  family varchar(32) NOT NULL CHECK (family IN ('workload','section','browse','waitlist','registration','late_transition')),
  programme_key varchar(64) NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  kind varchar(16) NOT NULL CHECK (kind IN ('draft','published','withdrawn')),
  base_id uuid,
  draft_id uuid,
  actor_id uuid NOT NULL,
  reason varchar(500) NOT NULL CHECK (btrim(reason) <> ''),
  evidence text[] NOT NULL CHECK (cardinality(evidence) BETWEEN 1 AND 100),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz NOT NULL CHECK (effective_to > effective_from),
  -- Rule values, one typed column each; which are set follows the family.
  max_courses integer CHECK (max_courses > 0),
  max_credit_hundredths integer CHECK (max_credit_hundredths > 0),
  section_mode varchar(32) CHECK (section_mode IN ('learner_choice','administrator_placement')),
  categories text[] NOT NULL DEFAULT '{}',
  offer_expiry_hours integer CHECK (offer_expiry_hours > 0),
  load_kinds text[] NOT NULL DEFAULT '{}',
  load_maximums integer[] NOT NULL DEFAULT '{}' CHECK (0 < ALL (load_maximums)),
  accommodation_authority varchar(64),
  transition_kinds text[] NOT NULL DEFAULT '{}' CHECK (transition_kinds <@ ARRAY['drop','swap']::text[]),
  academic_notation varchar(64),
  notice_decision_required boolean,
  refund_decision_required boolean,
  intent_id varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_policy_facts_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT tertiary_policy_facts_revision_key UNIQUE (tenant_id, organization_id, family, programme_key, revision),
  CONSTRAINT tertiary_policy_facts_scoped_id UNIQUE (tenant_id, organization_id, family, programme_key, id),
  FOREIGN KEY (tenant_id, organization_id, family, programme_key, base_id)
    REFERENCES public.tertiary_policy_facts(tenant_id, organization_id, family, programme_key, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, organization_id, family, programme_key, draft_id)
    REFERENCES public.tertiary_policy_facts(tenant_id, organization_id, family, programme_key, id) ON DELETE RESTRICT,
  CHECK ((family IN ('section','browse','waitlist') AND btrim(programme_key) <> '') OR
         (family IN ('workload','registration','late_transition') AND programme_key = '')),
  CHECK (CASE family
    WHEN 'workload' THEN max_courses IS NOT NULL AND max_credit_hundredths IS NOT NULL
    WHEN 'section' THEN section_mode IS NOT NULL
    WHEN 'browse' THEN cardinality(categories) BETWEEN 1 AND 100
    WHEN 'waitlist' THEN offer_expiry_hours IS NOT NULL
    WHEN 'registration' THEN cardinality(load_kinds) BETWEEN 1 AND 100
      AND cardinality(load_kinds) = cardinality(load_maximums)
    ELSE cardinality(transition_kinds) > 0 AND notice_decision_required IS NOT NULL
      AND refund_decision_required IS NOT NULL
  END),
  CHECK ((kind = 'draft' AND draft_id IS NULL) OR (kind = 'published' AND draft_id IS NOT NULL) OR
         (kind = 'withdrawn' AND base_id IS NOT NULL AND draft_id IS NULL))
);
CREATE UNIQUE INDEX tertiary_policy_facts_head_once ON public.tertiary_policy_facts
  (tenant_id, organization_id, family, programme_key, coalesce(base_id, '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE kind <> 'draft';
CREATE UNIQUE INDEX tertiary_policy_facts_draft_once ON public.tertiary_policy_facts(draft_id) WHERE kind = 'published';
ALTER TABLE public.tertiary_policy_facts ENABLE ROW LEVEL SECURITY;
CREATE POLICY tertiary_policy_facts_deny_direct ON public.tertiary_policy_facts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.tertiary_policy_facts FROM anon, authenticated;
GRANT SELECT, INSERT ON public.tertiary_policy_facts TO service_role;
CREATE FUNCTION public.tertiary_policy_facts_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'TERTIARY_POLICY_APPEND_ONLY' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER tertiary_policy_facts_no_change BEFORE UPDATE OR DELETE ON public.tertiary_policy_facts
  FOR EACH ROW EXECUTE FUNCTION public.tertiary_policy_facts_immutable();
CREATE TRIGGER tertiary_policy_facts_no_truncate BEFORE TRUNCATE ON public.tertiary_policy_facts
  FOR EACH STATEMENT EXECUTE FUNCTION public.tertiary_policy_facts_immutable();
COMMIT;
