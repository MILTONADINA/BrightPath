-- Feature 30, "Founder set-up grants" (PROVISIONAL, brief b1231). Two things:
-- 1. the founder-issuer guard of 20261230011600 also admits the named set-up
--    grants the sign-up writes, and nothing else from that issuer;
-- 2. a one-time back-fill of the same list for a school whose only
--    administrator holds the role grant.
-- Practice candidate: no release admission. No table, column or existing row
-- changes; the back-fill only adds grants and their issue events. Replay-safe.
-- Forward recovery: a later migration restores the earlier guard body;
-- back-filled grants are withdrawn with a revocation row, never deleted.
BEGIN;

CREATE OR REPLACE FUNCTION public.school_signup_policy_founder_check() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE a public.school_signup_founder_authorizations; p public.school_signup_policy_versions;
BEGIN
  IF TG_TABLE_NAME = 'access_grants' THEN
    SELECT * INTO p FROM public.school_signup_policy_versions WHERE id = NEW.granted_by;
    IF NOT FOUND THEN RETURN NEW; END IF;
    IF NEW.role IS NULL THEN
      -- A named set-up grant: the founder of this very transaction, at that
      -- school, one operation of the closed list, with its issue event.
      IF NEW.scope_kind = 'SCHOOL' AND NOT NEW.delegable AND NEW.mfa_condition = 'NONE'
        AND cardinality(NEW.operations) = 1
        AND NEW.operations <@ ARRAY['BP-ACADEMIC-LEVEL-001','BP-ACADEMIC-CALENDAR-001',
          'BP-ACADEMIC-COHORT-001','BP-INVITATION-ISSUE-001']::text[]
        AND NEW.purposes = '{}' AND NEW.forbidden_purposes = '{}' AND NEW.status = 'ACTIVE'
        AND NEW.version = 1 AND NEW.parent_grant_id IS NULL
        AND NEW.effective_from = transaction_timestamp() AND NEW.effective_to IS NULL
        AND EXISTS (SELECT 1 FROM public.school_signup_founder_authorizations f
          WHERE f.tenant_id = NEW.tenant_id AND f.organization_id = NEW.organization_id
            AND f.founder_subject = NEW.principal_id AND f.policy_id = p.id
            AND f.transaction_id = pg_current_xact_id()::text)
        AND EXISTS (SELECT 1 FROM public.access_grant_events e
          WHERE e.grant_id = NEW.id AND e.tenant_id = NEW.tenant_id
            AND e.organization_id = NEW.organization_id AND e.actor_id = p.id
            AND e.kind = 'ISSUED' AND e.to_version = 1 AND e.request_digest = NEW.request_digest)
      THEN RETURN NEW; END IF;
      RAISE EXCEPTION 'SCHOOL_SIGNUP_POLICY_ISSUER_REFUSED' USING ERRCODE = '42501';
    END IF;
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

-- The back-fill is not a sign-up, so the founder guard does not apply to it.
-- It is off for these inserts only, inside this transaction.
ALTER TABLE public.access_grants DISABLE TRIGGER school_signup_policy_founder_grant;

WITH issuer AS (
  SELECT id FROM public.school_signup_policy_versions
  WHERE effective_from <= transaction_timestamp()
  ORDER BY effective_from DESC, version DESC LIMIT 1
), admins AS (
  SELECT g.tenant_id, g.organization_id, g.principal_id, g.id AS role_grant_id
  FROM public.access_grants g
  JOIN public.organizations o ON o.id = g.organization_id AND o.tenant_id = g.tenant_id
    AND o.type = 'school' AND o.is_active IS DISTINCT FROM false AND o.archived_at IS NULL
  JOIN public.profiles pr ON pr.id = g.principal_id AND pr.tenant_id = g.tenant_id
    AND pr.archived_at IS NULL AND (pr.status IS NULL OR pr.status = 'active')
  WHERE g.role = 'school_administrator' AND g.scope_kind = 'SCHOOL' AND g.status = 'ACTIVE'
    AND g.purposes = '{}'
    AND g.effective_from <= transaction_timestamp()
    AND (g.effective_to IS NULL OR g.effective_to > transaction_timestamp())
    AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
      WHERE r.grant_id = g.id AND r.tenant_id = g.tenant_id)
), sole AS (
  SELECT tenant_id, organization_id, min(principal_id::text)::uuid AS principal_id,
    min(role_grant_id::text) AS role_grant_id
  FROM admins GROUP BY tenant_id, organization_id
  HAVING count(DISTINCT principal_id) = 1
), wanted AS (
  SELECT s.tenant_id, s.organization_id, s.principal_id, c.capability, i.id AS issuer,
    md5('founder-setup:' || s.role_grant_id || ':' || c.capability)::uuid AS intent_id,
    encode(sha256(convert_to('founder-setup:' || s.role_grant_id || ':' || c.capability, 'UTF8')), 'hex') AS digest
  FROM sole s
  CROSS JOIN issuer i
  CROSS JOIN unnest(ARRAY['BP-ACADEMIC-LEVEL-001','BP-ACADEMIC-CALENDAR-001',
    'BP-ACADEMIC-COHORT-001','BP-INVITATION-ISSUE-001']::text[]) AS c(capability)
  -- Never issued twice, and a withdrawn one is not issued again.
  WHERE i.id <> s.principal_id
    AND NOT EXISTS (SELECT 1 FROM public.access_grants n
      WHERE n.tenant_id = s.tenant_id AND n.organization_id = s.organization_id
        AND n.principal_id = s.principal_id AND n.role IS NULL
        AND n.operations = ARRAY[c.capability])
), issued AS (
  INSERT INTO public.access_grants (tenant_id, organization_id, principal_id, scope_kind,
    operations, mfa_condition, effective_from, status, version, granted_by, intent_id,
    request_digest, grant_key)
  SELECT tenant_id, organization_id, principal_id, 'SCHOOL', ARRAY[capability], 'NONE',
    transaction_timestamp(), 'ACTIVE', 1, issuer, intent_id, digest, digest
  FROM wanted
  ON CONFLICT DO NOTHING
  RETURNING id, tenant_id, organization_id, granted_by, intent_id, request_digest
)
INSERT INTO public.access_grant_events (tenant_id, organization_id, grant_id, kind, to_version,
  effective_at, actor_id, intent_id, request_digest, reason)
SELECT tenant_id, organization_id, id, 'ISSUED', 1, transaction_timestamp(), granted_by,
  intent_id, request_digest, 'founder-setup:backfill:20261230012400'
FROM issued;

-- Deferred checks queued above must run before the table can be altered again.
SET CONSTRAINTS ALL IMMEDIATE;
ALTER TABLE public.access_grants ENABLE TRIGGER school_signup_policy_founder_grant;
COMMIT;
