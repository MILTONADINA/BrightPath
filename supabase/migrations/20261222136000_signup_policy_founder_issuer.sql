-- Practice candidate; no release admission. The published policy, never a
-- synthetic person/operator, is the issuer of the one first-administrator grant.
-- CONTROL_PLANE policy identity; tenant-scoped immutable issuance provenance.
-- Forward recovery: issuance rows are retained; a later policy version supersedes.
BEGIN;
ALTER TABLE public.school_signup_policy_versions
  ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  ADD COLUMN founder_operations text[] NOT NULL DEFAULT ARRAY['BP-SESSION-REVOKE-001','BP-INVITATION-ISSUE-001','BP-INVITATION-REVOKE-001','BP-IDENTITY-RECOVERY-ASSIST-001','BP-INVITATION-REISSUE-001','BP-GRANT-ISSUE-001','BP-GRANT-REVOKE-001','BP-ACADEMIC-CALENDAR-001','BP-ACADEMIC-LEVEL-001','BP-ACADEMIC-SUBJECT-001','BP-ACADEMIC-COHORT-001','BP-ACADEMIC-ASSIGNMENT-001','BP-ASSESSMENT-POLICY-001','BP-ENROLMENT-CREATE-001','BP-LEARNER-ONBOARD-001','BP-LEARNER-ONBOARD-BATCH-001','BP-ENROLMENT-BATCH-001','BP-PROGRESSION-WITHDRAW-001','BP-ATTENDANCE-POLICY-001','BP-ATTENDANCE-PROJECTION-001','BP-ASSESSMENT-DEFINE-001','BP-GRADE-APPROVE-001','BP-GRADE-PUBLISH-001','BP-GRADE-CORRECT-001','BP-GRADE-WITHDRAW-001','BP-REPORT-VIEW-001','BP-AUDIT-SEARCH-001'];
CREATE TABLE public.school_signup_founder_authorizations (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),
  school_id uuid NOT NULL UNIQUE,
  organization_id uuid NOT NULL,
  signup_id uuid NOT NULL UNIQUE,
  founder_subject uuid NOT NULL REFERENCES auth.users(id),
  policy_version integer NOT NULL REFERENCES public.school_signup_policy_versions(version),
  policy_id uuid NOT NULL REFERENCES public.school_signup_policy_versions(id),
  grant_id uuid NOT NULL UNIQUE REFERENCES public.access_grants(id),
  transaction_id text NOT NULL DEFAULT pg_current_xact_id()::text,
  FOREIGN KEY (tenant_id, school_id) REFERENCES public.schools(tenant_id,id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id,tenant_id),
  FOREIGN KEY (signup_id) REFERENCES public.school_signup_commits(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX school_signup_founder_authorizations_scope
  ON public.school_signup_founder_authorizations(tenant_id, organization_id);
ALTER TABLE public.school_signup_founder_authorizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY school_signup_founder_authorizations_deny_direct ON public.school_signup_founder_authorizations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.school_signup_founder_authorizations FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.school_signup_founder_authorizations TO service_role;
CREATE TRIGGER school_signup_founder_authorizations_retained
  BEFORE UPDATE OR DELETE OR TRUNCATE ON public.school_signup_founder_authorizations
  FOR EACH STATEMENT EXECUTE FUNCTION public.school_signup_retained_guard();

CREATE FUNCTION public.school_signup_policy_founder_check() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE a public.school_signup_founder_authorizations; p public.school_signup_policy_versions;
BEGIN
  IF TG_TABLE_NAME = 'access_grants' THEN
    SELECT * INTO p FROM public.school_signup_policy_versions WHERE id = NEW.granted_by;
    IF NOT FOUND THEN RETURN NEW; END IF;
    SELECT * INTO a FROM public.school_signup_founder_authorizations WHERE grant_id = NEW.id;
  ELSE
    a := NEW;
    SELECT * INTO p FROM public.school_signup_policy_versions WHERE version = a.policy_version;
  END IF;
  IF a.grant_id IS NULL OR a.transaction_id <> pg_current_xact_id()::text OR NOT EXISTS (
    SELECT 1 FROM public.access_grants g
    JOIN public.schools s ON s.id = a.school_id AND s.tenant_id = a.tenant_id
    JOIN public.tenants t ON t.id = a.tenant_id
    JOIN public.organizations o ON o.id = a.organization_id AND o.tenant_id = a.tenant_id
    JOIN public.school_signup_commits c ON c.id = a.signup_id AND c.tenant_id = a.tenant_id
    JOIN public.self_signup_registrations r ON r.subject_id = a.founder_subject AND r.email = c.verified_email
    JOIN auth.users u ON u.id = r.subject_id AND lower(btrim(u.email)) = r.email
    WHERE g.id = a.grant_id AND g.tenant_id = a.tenant_id AND g.organization_id = a.organization_id
      AND s.organization_id = a.organization_id AND c.school_id = a.school_id
      AND c.organization_id = a.organization_id AND c.founder_subject = a.founder_subject
      AND c.policy_version = a.policy_version AND g.principal_id = a.founder_subject
      AND g.granted_by = p.id AND a.policy_id = p.id AND g.intent_id = a.signup_id
      AND g.operations = p.founder_operations AND g.purposes = '{}' AND g.forbidden_purposes = '{}'
      AND g.effective_from = transaction_timestamp() AND g.effective_to IS NULL
      AND EXISTS (SELECT 1 FROM public.access_grant_events e WHERE e.grant_id=g.id AND e.tenant_id=a.tenant_id
        AND e.organization_id=a.organization_id AND e.actor_id=p.id AND e.intent_id=a.signup_id
        AND e.kind='ISSUED' AND e.to_version=1 AND e.request_digest=g.request_digest)
      AND g.role = 'school_administrator' AND g.scope_kind = 'SCHOOL' AND g.mfa_condition = 'REQUIRED'
      AND g.status = 'ACTIVE' AND g.version = 1 AND g.parent_grant_id IS NULL AND NOT g.delegable
      AND r.state = 'confirmed' AND r.verified_at IS NOT NULL AND u.email_confirmed_at IS NOT NULL
      AND p.effective_from <= transaction_timestamp()
      AND p.version = (SELECT version FROM public.school_signup_policy_versions
        WHERE effective_from <= transaction_timestamp() ORDER BY effective_from DESC,version DESC LIMIT 1)
      AND s.xmin::text = pg_current_xact_id()::text AND t.xmin::text = pg_current_xact_id()::text
      AND o.xmin::text = pg_current_xact_id()::text
      AND NOT EXISTS (SELECT 1 FROM public.access_grants other WHERE other.tenant_id = a.tenant_id
        AND other.organization_id = a.organization_id AND other.role = 'school_administrator' AND other.id <> g.id)
  ) THEN RAISE EXCEPTION 'SCHOOL_SIGNUP_POLICY_ISSUER_REFUSED' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.school_signup_policy_founder_check() FROM PUBLIC, anon, authenticated;
CREATE CONSTRAINT TRIGGER school_signup_policy_founder_authorization
  AFTER INSERT ON public.school_signup_founder_authorizations DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.school_signup_policy_founder_check();
CREATE CONSTRAINT TRIGGER school_signup_policy_founder_grant
  AFTER INSERT ON public.access_grants DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.school_signup_policy_founder_check();
COMMIT;
