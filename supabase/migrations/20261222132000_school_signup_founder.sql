-- Practice-only founder candidate. No route, release admission or live activation.
-- Platform tables: closed CONTROL_PLANE catalogue class for versioned policy and
-- operator decisions; PUBLICATION/PRE_PRINCIPAL candidate for the founder lookup
-- in school_signup_commits. The server derives subject/email and every new scope.
-- Tenant rows have tenant_id; none of these tables is browser-accessible.
-- Forward recovery: facts are retained; a later policy version supersedes.
-- Scope classes:
--   school_signup_policy_versions     CONTROL_PLANE owner: platform sign-up policy
--   school_signup_operator_decisions  CONTROL_PLANE owner: platform operators
BEGIN;
CREATE TABLE public.school_signup_policy_versions (
  version integer PRIMARY KEY CHECK (version > 0),
  effective_from timestamptz NOT NULL,
  max_schools_per_person integer NOT NULL CHECK (max_schools_per_person = 1),
  max_schools_per_email integer NOT NULL CHECK (max_schools_per_email = 1),
  duplicate_name_action text NOT NULL CHECK (duplicate_name_action = 'flag'),
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.school_signup_policy_versions
  (version, effective_from, max_schools_per_person, max_schools_per_email, duplicate_name_action)
VALUES (1, '2026-12-22T00:00:00Z', 1, 1, 'flag');

CREATE TABLE public.school_signup_operator_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  founder_subject uuid NOT NULL REFERENCES auth.users(id),
  verified_email text NOT NULL CHECK (verified_email = lower(btrim(verified_email))),
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 1 AND 128),
  recorded_by uuid NOT NULL REFERENCES auth.users(id),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (recorded_by <> founder_subject),
  CHECK (expires_at > created_at),
  UNIQUE (founder_subject, idempotency_key)
);
COMMENT ON TABLE public.school_signup_operator_decisions IS
  'CONTROL_PLANE: only the independently authorized operator writer may record a second-school decision; no applicant write path.';

CREATE TABLE public.school_signup_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  founder_subject uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id),
  UNIQUE (tenant_id, founder_subject)
);
CREATE TABLE public.school_signup_commits (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL UNIQUE REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES public.schools(id),
  founder_subject uuid NOT NULL REFERENCES auth.users(id),
  verified_email text NOT NULL CHECK (verified_email = lower(btrim(verified_email))),
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 1 AND 128),
  request text NOT NULL,
  policy_version integer NOT NULL REFERENCES public.school_signup_policy_versions(version),
  decision_id uuid UNIQUE REFERENCES public.school_signup_operator_decisions(id),
  normalized_name text NOT NULL CHECK (length(normalized_name) > 0),
  country_code varchar(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  expected_student_count integer NOT NULL CHECK (expected_student_count >= 0),
  result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id),
  FOREIGN KEY (tenant_id, founder_subject) REFERENCES public.school_signup_memberships(tenant_id, founder_subject),
  UNIQUE (founder_subject, idempotency_key)
);
CREATE INDEX school_signup_memberships_scope
  ON public.school_signup_memberships(tenant_id, organization_id);
CREATE INDEX school_signup_commits_scope
  ON public.school_signup_commits(tenant_id, organization_id);
CREATE INDEX school_signup_commits_email ON public.school_signup_commits(verified_email);
CREATE INDEX school_signup_commits_duplicate ON public.school_signup_commits(country_code, normalized_name);
COMMENT ON TABLE public.school_signup_commits IS
  'PUBLICATION/PRE_PRINCIPAL candidate: own-subject replay only; cross-tenant email/name reads produce deny/flag only, never existing identifiers.';

ALTER TABLE public.school_signup_policy_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_signup_operator_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_signup_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_signup_commits ENABLE ROW LEVEL SECURITY;
CREATE POLICY school_signup_policy_versions_deny_direct ON public.school_signup_policy_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY school_signup_operator_decisions_deny_direct ON public.school_signup_operator_decisions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY school_signup_memberships_deny_direct ON public.school_signup_memberships
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY school_signup_commits_deny_direct ON public.school_signup_commits
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.school_signup_policy_versions, public.school_signup_operator_decisions,
  public.school_signup_memberships, public.school_signup_commits FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.school_signup_policy_versions, public.school_signup_operator_decisions,
  public.school_signup_memberships, public.school_signup_commits TO service_role;
GRANT INSERT ON public.school_signup_memberships, public.school_signup_commits TO service_role;
-- Policy and decision INSERT belongs to the reviewed operator integration, not the signup service.
CREATE FUNCTION public.school_signup_retained_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'School signup facts are retained and immutable' USING ERRCODE = '42501';
END;
$$;
REVOKE ALL ON FUNCTION public.school_signup_retained_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER school_signup_policy_immutable BEFORE UPDATE OR DELETE OR TRUNCATE
  ON public.school_signup_policy_versions FOR EACH STATEMENT EXECUTE FUNCTION public.school_signup_retained_guard();
CREATE TRIGGER school_signup_decision_immutable BEFORE UPDATE OR DELETE OR TRUNCATE
  ON public.school_signup_operator_decisions FOR EACH STATEMENT EXECUTE FUNCTION public.school_signup_retained_guard();
CREATE TRIGGER school_signup_membership_immutable BEFORE UPDATE OR DELETE OR TRUNCATE
  ON public.school_signup_memberships FOR EACH STATEMENT EXECUTE FUNCTION public.school_signup_retained_guard();
CREATE TRIGGER school_signup_commit_immutable BEFORE UPDATE OR DELETE OR TRUNCATE
  ON public.school_signup_commits FOR EACH STATEMENT EXECUTE FUNCTION public.school_signup_retained_guard();
COMMIT;
