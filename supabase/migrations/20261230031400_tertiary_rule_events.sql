BEGIN;
CREATE TABLE public.tertiary_rule_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 family text NOT NULL,
 version integer NOT NULL CHECK (version > 0),
 action text NOT NULL CHECK (action IN ('draft','publish')),
 actor_id uuid NOT NULL,
 intent_id uuid NOT NULL,
 reason text NOT NULL CHECK (btrim(reason) <> ''),
 effective_from date NOT NULL,
 kinds text[] NOT NULL CHECK (cardinality(kinds) BETWEEN 1 AND 100),
 limits integer[] NOT NULL,
 authority text,
 notation text,
 notice_required boolean,
 refund_required boolean,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT tertiary_rule_version_key UNIQUE (tenant_id,organization_id,family,version),
 CONSTRAINT tertiary_rule_intent_key UNIQUE (tenant_id,organization_id,intent_id),
 CHECK ((family='registration_policy' AND cardinality(kinds)=cardinality(limits)
         AND 0 <= ALL(limits) AND notice_required IS NULL AND refund_required IS NULL AND notation IS NULL)
     OR (family='late_transition_policy' AND cardinality(limits)=0 AND authority IS NULL
         AND kinds <@ ARRAY['drop','swap'] AND notice_required IS NOT NULL AND refund_required IS NOT NULL))
);
ALTER TABLE public.tertiary_rule_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY tertiary_rule_events_deny_direct ON public.tertiary_rule_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.tertiary_rule_events FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.tertiary_rule_events TO service_role;
COMMIT;
