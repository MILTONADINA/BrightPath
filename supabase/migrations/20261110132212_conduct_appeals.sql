-- FR-013 / US-60.6 and FR-015 / US-60.7 (feature 60, conduct and due process).
-- Versioned conduct policy supplies the appeal window. A school policy value that
-- is not configured stays NULL and the dependent appeal refuses with POLICY_MISSING;
-- no default window is invented. An appeal and its decision are append-only:
-- an overturn supersedes the finding in the learner projection while the original
-- hearing and decision rows are kept.
BEGIN;

CREATE TABLE IF NOT EXISTS public.conduct_policy_versions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  jurisdiction        text NOT NULL CHECK (char_length(btrim(jurisdiction)) BETWEEN 1 AND 60),
  effective_from      timestamptz NOT NULL,
  effective_until     timestamptz,
  appeal_window_days  integer CHECK (appeal_window_days IS NULL OR appeal_window_days > 0),
  created_by          uuid,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_policy_versions_window CHECK (
    effective_until IS NULL OR effective_until > effective_from)
);

CREATE TABLE IF NOT EXISTS public.conduct_appeals (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id             uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id                  uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  behavior_incident_id        uuid NOT NULL,
  hearing_id                  uuid NOT NULL,
  policy_version_id           uuid NOT NULL REFERENCES public.conduct_policy_versions(id),
  intent_id                   uuid NOT NULL,
  request_digest              text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  appellant_user_id           uuid NOT NULL,
  filed_at                    timestamptz NOT NULL,
  finding_decided_at          timestamptz NOT NULL,
  window_days_applied         integer NOT NULL CHECK (window_days_applied > 0),
  deadline_exception_id       text CHECK (deadline_exception_id IS NULL OR btrim(deadline_exception_id) <> ''),
  channel_available           boolean NOT NULL,
  channel_exception_id        text CHECK (channel_exception_id IS NULL OR btrim(channel_exception_id) <> ''),
  created_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_appeals_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT conduct_appeals_incident_tenant_fk
    FOREIGN KEY (behavior_incident_id, tenant_id)
    REFERENCES public.behavior_incidents (id, tenant_id),
  CONSTRAINT conduct_appeals_hearing_tenant_fk
    FOREIGN KEY (hearing_id, tenant_id)
    REFERENCES public.disciplinary_hearings (id, tenant_id)
);

CREATE TABLE IF NOT EXISTS public.conduct_appeal_decisions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  appeal_id           uuid NOT NULL REFERENCES public.conduct_appeals(id) ON DELETE CASCADE,
  outcome             text NOT NULL CHECK (outcome IN ('upheld', 'overturned')),
  reasons             text NOT NULL CHECK (btrim(reasons) <> ''),
  reviewer_user_id    uuid NOT NULL,
  decided_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_appeal_decisions_one_per_appeal UNIQUE (tenant_id, appeal_id)
);

CREATE OR REPLACE FUNCTION public.conduct_appeal_records_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'conduct appeal records are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS conduct_policy_versions_append_only ON public.conduct_policy_versions;
CREATE TRIGGER conduct_policy_versions_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.conduct_appeal_records_append_only();

DROP TRIGGER IF EXISTS conduct_appeals_append_only ON public.conduct_appeals;
CREATE TRIGGER conduct_appeals_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_appeals
  FOR EACH ROW EXECUTE FUNCTION public.conduct_appeal_records_append_only();

DROP TRIGGER IF EXISTS conduct_appeal_decisions_append_only ON public.conduct_appeal_decisions;
CREATE TRIGGER conduct_appeal_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_appeal_decisions
  FOR EACH ROW EXECUTE FUNCTION public.conduct_appeal_records_append_only();

-- The NestJS backend (service_role) is the only reader and writer; it predicates
-- every query on tenant and school. Client roles read nothing.
ALTER TABLE public.conduct_policy_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conduct_appeals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conduct_appeal_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_policy_versions_deny_direct ON public.conduct_policy_versions;
CREATE POLICY conduct_policy_versions_deny_direct ON public.conduct_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS conduct_appeals_deny_direct ON public.conduct_appeals;
CREATE POLICY conduct_appeals_deny_direct ON public.conduct_appeals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS conduct_appeal_decisions_deny_direct ON public.conduct_appeal_decisions;
CREATE POLICY conduct_appeal_decisions_deny_direct ON public.conduct_appeal_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
