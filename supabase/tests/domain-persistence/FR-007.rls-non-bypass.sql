-- FR-007 (BP-BLUEPRINT-0037-AC-001) and FR-003 (BP-BLUEPRINT-0031-AC-001),
-- subject-to-RLS half: the feature-14 tables deny direct reads and writes to
-- the non-bypass roles anon and authenticated, and a foreign tenant UUID, a
-- null scope or a forged global class in the caller's JWT claims never opens a
-- row. Policies are exercised under the actual roles (SET LOCAL ROLE), not
-- inferred from catalog text. The backend half is
-- backend/src/common/domain-persistence-review/FR-003.isolation-denial.spec.ts.
--
-- Run against a local replay of supabase/migrations (never a hosted project):
--   supabase test db   (or pg_prove -d <local replay url> supabase/tests/domain-persistence/*.sql)
-- Everything runs in one transaction and is rolled back.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;

SELECT * FROM no_plan();

-- --------------------------------------------------------------------------
-- 1. Static protection is present and the test roles really are non-bypass.
-- --------------------------------------------------------------------------
SELECT ok(NOT r.rolbypassrls AND NOT r.rolsuper, format('%s is a non-bypass role', r.rolname))
  FROM pg_roles r WHERE r.rolname IN ('anon', 'authenticated');

SELECT ok(c.relrowsecurity, format('%s has ROW LEVEL SECURITY enabled', c.relname))
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
   AND c.relname IN ('tenant_provisioning_intents', 'tenant_lifecycle_transitions', 'tenant_config_versions',
                     'enrolment_exits', 'membership_end_events', 'release_labels');

SELECT is(
  (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relrowsecurity
      AND c.relname IN ('tenant_provisioning_intents', 'tenant_lifecycle_transitions', 'tenant_config_versions',
                        'enrolment_exits', 'membership_end_events', 'release_labels')),
  6, 'all six feature-14 tables exist with RLS enabled');

SELECT policies_are('public', 'tenant_provisioning_intents', ARRAY['tenant_provisioning_intents_deny_direct']);
SELECT policies_are('public', 'tenant_lifecycle_transitions', ARRAY['tenant_lifecycle_transitions_deny_direct']);
SELECT policies_are('public', 'tenant_config_versions', ARRAY['tenant_config_versions_deny_direct']);
SELECT policies_are('public', 'enrolment_exits', ARRAY['enrolment_exits_deny_direct']);
SELECT policies_are('public', 'membership_end_events', ARRAY['membership_end_events_deny_direct']);
SELECT policies_are('public', 'release_labels', ARRAY['release_labels_deny_direct']);

-- --------------------------------------------------------------------------
-- 2. Seed rows as the migration owner for two tenants (rolled back at the end).
-- --------------------------------------------------------------------------
INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES
  ('a0000000-0000-4000-8000-00000000000a', 'FR-007 Tenant A', 'school', 'fr007-tenant-a', 'KE'),
  ('b0000000-0000-4000-8000-00000000000b', 'FR-007 Tenant B', 'school', 'fr007-tenant-b', 'KE');
INSERT INTO public.organizations (id, tenant_id, name, type) VALUES
  ('a1000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-00000000000a', 'FR-007 School A1', 'school'),
  ('b1000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'FR-007 School B1', 'school');

INSERT INTO public.tenant_provisioning_intents
  (intent_id, provider_subject_hash, request_digest, topology, state, tenant_id, recovery_owner, operator_id, expires_at)
VALUES
  ('a2000000-0000-4000-8000-0000000000a2', repeat('a', 64), repeat('1', 64), 'STANDALONE', 'COMMITTED',
   'a0000000-0000-4000-8000-00000000000a', 'platform operations', 'a3000000-0000-4000-8000-0000000000a3', now() + interval '1 day');
INSERT INTO public.tenant_lifecycle_transitions
  (tenant_id, version, from_state, to_state, actor_id, reason, effective_at, intent_id, request_digest)
VALUES
  ('a0000000-0000-4000-8000-00000000000a', 1, NULL, 'PENDING', 'a3000000-0000-4000-8000-0000000000a3', 'FR-007 seed',
   now(), 'a4000000-0000-4000-8000-0000000000a4', repeat('2', 64));
INSERT INTO public.tenant_config_versions
  (tenant_id, organization_id, key, value, schema_version, version, effective_from, intent_id, request_digest, created_by)
VALUES
  ('a0000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-0000000000a1', 'fr007.key', '{"v":1}', 1, 1,
   current_date, 'a5000000-0000-4000-8000-0000000000a5', repeat('3', 64), 'a3000000-0000-4000-8000-0000000000a3');
INSERT INTO public.release_labels (artifact_ref, claim) VALUES ('fr007-artifact@0.0.0-local', 'LOCAL_GREEN');

SELECT is((SELECT count(*)::int FROM public.tenant_provisioning_intents WHERE tenant_id = 'a0000000-0000-4000-8000-00000000000a'),
  1, 'seed: provisioning intent visible to the migration owner');
SELECT is((SELECT count(*)::int FROM public.tenant_config_versions WHERE key = 'fr007.key'),
  1, 'seed: config version visible to the migration owner');

-- A write probe that runs as the current role and reports what happened,
-- without aborting the transaction: '<n>' rows, 'denied' (42501: privilege or
-- RLS WITH CHECK), or 'refused' (23514: append-only trigger / CHECK).
CREATE FUNCTION pg_temp.fr007_try(sql text) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER AS $fn$
DECLARE n integer;
BEGIN
  EXECUTE sql;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n::text;
EXCEPTION
  WHEN insufficient_privilege THEN RETURN 'denied';
  WHEN check_violation THEN RETURN 'refused';
END;
$fn$;
GRANT EXECUTE ON FUNCTION pg_temp.fr007_try(text) TO anon, authenticated;

-- Read probe: a row count, or -1 when the role has no SELECT privilege at all
-- (also a denial; the point is that zero rows are ever disclosed).
CREATE FUNCTION pg_temp.fr007_count(sql text) RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER AS $fn$
DECLARE n integer;
BEGIN
  EXECUTE sql INTO n;
  RETURN n;
EXCEPTION
  WHEN insufficient_privilege THEN RETURN -1;
END;
$fn$;
GRANT EXECUTE ON FUNCTION pg_temp.fr007_count(text) TO anon, authenticated;

-- --------------------------------------------------------------------------
-- 3. Under each non-bypass role and each hostile claim set, no row is read
--    and no write lands.
-- --------------------------------------------------------------------------
CREATE TEMP TABLE fr007_claims (label text, role_name text, claims text) ON COMMIT DROP;
INSERT INTO fr007_claims VALUES
  -- caller of tenant B naming tenant A's valid UUID
  ('foreign tenant UUID', 'authenticated',
   '{"sub":"b3000000-0000-4000-8000-0000000000b3","role":"authenticated","tenant_id":"b0000000-0000-4000-8000-00000000000b","app_metadata":{"tenant_id":"b0000000-0000-4000-8000-00000000000b"}}'),
  -- the caller's own tenant is A, still no direct path (deny-direct)
  ('own tenant, direct path', 'authenticated',
   '{"sub":"a3000000-0000-4000-8000-0000000000a3","role":"authenticated","tenant_id":"a0000000-0000-4000-8000-00000000000a","app_metadata":{"tenant_id":"a0000000-0000-4000-8000-00000000000a"}}'),
  ('null scope', 'authenticated',
   '{"sub":"c3000000-0000-4000-8000-0000000000c3","role":"authenticated","tenant_id":null,"app_metadata":{"tenant_id":null}}'),
  ('forged global class', 'authenticated',
   '{"sub":"d3000000-0000-4000-8000-0000000000d3","role":"authenticated","scope_class":"CONTROL_PLANE","app_metadata":{"scope_class":"PLATFORM_CATALOGUE","role":"platform_admin","tenant_id":"*"}}'),
  ('anonymous', 'anon', '{"role":"anon"}');
GRANT SELECT ON fr007_claims TO anon, authenticated;

CREATE TEMP TABLE fr007_results (label text, check_name text, outcome text) ON COMMIT DROP;
GRANT INSERT, SELECT ON fr007_results TO anon, authenticated;

-- Probes run as each role in turn; results are written to a temp table the
-- roles may insert into and asserted afterwards as the owner.
SELECT ok(set_config('request.jwt.claims', claims, true) IS NOT NULL, 'claims set: foreign tenant UUID') FROM fr007_claims WHERE label = 'foreign tenant UUID';
SET LOCAL ROLE authenticated;
INSERT INTO fr007_results
SELECT 'foreign tenant UUID', t.check_name, t.outcome FROM (VALUES
  ('read provisioning', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_provisioning_intents$$)::text),
  ('read transitions', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_lifecycle_transitions WHERE tenant_id = 'a0000000-0000-4000-8000-00000000000a'$$)::text),
  ('read config', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_config_versions WHERE tenant_id = 'a0000000-0000-4000-8000-00000000000a'$$)::text),
  ('read exits', pg_temp.fr007_count($$SELECT count(*)::int FROM public.enrolment_exits$$)::text),
  ('read end events', pg_temp.fr007_count($$SELECT count(*)::int FROM public.membership_end_events$$)::text),
  ('read release labels', pg_temp.fr007_count($$SELECT count(*)::int FROM public.release_labels$$)::text),
  ('insert config into A', pg_temp.fr007_try($$INSERT INTO public.tenant_config_versions (tenant_id, organization_id, key, value, schema_version, version, effective_from, intent_id, request_digest, created_by) VALUES ('a0000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-0000000000a1', 'fr007.forged', '{}', 1, 1, current_date, gen_random_uuid(), repeat('4', 64), gen_random_uuid())$$)),
  ('insert release label', pg_temp.fr007_try($$INSERT INTO public.release_labels (artifact_ref, claim, present_receipts) VALUES ('fr007-forged', 'RELEASE_READY', ARRAY['signing','domain','provider','legal','activation'])$$)),
  ('insert transition', pg_temp.fr007_try($$INSERT INTO public.tenant_lifecycle_transitions (tenant_id, version, from_state, to_state, actor_id, reason, effective_at, intent_id, request_digest) VALUES ('a0000000-0000-4000-8000-00000000000a', 2, 'PENDING', 'ACTIVE', gen_random_uuid(), 'forged', now(), gen_random_uuid(), repeat('5', 64))$$)),
  ('update provisioning', pg_temp.fr007_try($$UPDATE public.tenant_provisioning_intents SET state = 'ABANDONED'$$)),
  ('update config', pg_temp.fr007_try($$UPDATE public.tenant_config_versions SET key = 'fr007.moved'$$)),
  ('delete transitions', pg_temp.fr007_try($$DELETE FROM public.tenant_lifecycle_transitions$$)),
  ('delete release labels', pg_temp.fr007_try($$DELETE FROM public.release_labels$$))
) AS t(check_name, outcome);
RESET ROLE;

SELECT ok(set_config('request.jwt.claims', claims, true) IS NOT NULL, 'claims set: own tenant, direct path') FROM fr007_claims WHERE label = 'own tenant, direct path';
SET LOCAL ROLE authenticated;
INSERT INTO fr007_results
SELECT 'own tenant, direct path', t.check_name, t.outcome FROM (VALUES
  ('read provisioning', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_provisioning_intents$$)::text),
  ('read transitions', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_lifecycle_transitions$$)::text),
  ('read config', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_config_versions$$)::text),
  ('read release labels', pg_temp.fr007_count($$SELECT count(*)::int FROM public.release_labels$$)::text),
  ('insert config', pg_temp.fr007_try($$INSERT INTO public.tenant_config_versions (tenant_id, organization_id, key, value, schema_version, version, effective_from, intent_id, request_digest, created_by) VALUES ('a0000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-0000000000a1', 'fr007.direct', '{}', 1, 2, current_date, gen_random_uuid(), repeat('6', 64), gen_random_uuid())$$)),
  ('update config', pg_temp.fr007_try($$UPDATE public.tenant_config_versions SET key = 'fr007.moved'$$)),
  ('delete config', pg_temp.fr007_try($$DELETE FROM public.tenant_config_versions$$))
) AS t(check_name, outcome);
RESET ROLE;

SELECT ok(set_config('request.jwt.claims', claims, true) IS NOT NULL, 'claims set: null scope') FROM fr007_claims WHERE label = 'null scope';
SET LOCAL ROLE authenticated;
INSERT INTO fr007_results
SELECT 'null scope', t.check_name, t.outcome FROM (VALUES
  ('read provisioning', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_provisioning_intents$$)::text),
  ('read null-tenant provisioning', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_provisioning_intents WHERE tenant_id IS NULL$$)::text),
  ('read config', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_config_versions$$)::text),
  ('insert null-tenant provisioning', pg_temp.fr007_try($$INSERT INTO public.tenant_provisioning_intents (intent_id, provider_subject_hash, request_digest, topology, recovery_owner, operator_id, expires_at) VALUES (gen_random_uuid(), repeat('c', 64), repeat('7', 64), 'STANDALONE', 'nobody', gen_random_uuid(), now() + interval '1 day')$$)),
  ('update provisioning', pg_temp.fr007_try($$UPDATE public.tenant_provisioning_intents SET tenant_id = NULL$$))
) AS t(check_name, outcome);
RESET ROLE;

SELECT ok(set_config('request.jwt.claims', claims, true) IS NOT NULL, 'claims set: forged global class') FROM fr007_claims WHERE label = 'forged global class';
SET LOCAL ROLE authenticated;
INSERT INTO fr007_results
SELECT 'forged global class', t.check_name, t.outcome FROM (VALUES
  ('read provisioning', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_provisioning_intents$$)::text),
  ('read transitions', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_lifecycle_transitions$$)::text),
  ('read config', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_config_versions$$)::text),
  ('read release labels', pg_temp.fr007_count($$SELECT count(*)::int FROM public.release_labels$$)::text),
  ('insert release label', pg_temp.fr007_try($$INSERT INTO public.release_labels (artifact_ref, claim) VALUES ('fr007-global', 'LOCAL_GREEN')$$)),
  ('update release labels', pg_temp.fr007_try($$UPDATE public.release_labels SET claim = 'PRODUCTION_COMPLETE'$$)),
  ('delete provisioning', pg_temp.fr007_try($$DELETE FROM public.tenant_provisioning_intents$$))
) AS t(check_name, outcome);
RESET ROLE;

SELECT ok(set_config('request.jwt.claims', claims, true) IS NOT NULL, 'claims set: anonymous') FROM fr007_claims WHERE label = 'anonymous';
SET LOCAL ROLE anon;
INSERT INTO fr007_results
SELECT 'anonymous', t.check_name, t.outcome FROM (VALUES
  ('read provisioning', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_provisioning_intents$$)::text),
  ('read transitions', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_lifecycle_transitions$$)::text),
  ('read config', pg_temp.fr007_count($$SELECT count(*)::int FROM public.tenant_config_versions$$)::text),
  ('read exits', pg_temp.fr007_count($$SELECT count(*)::int FROM public.enrolment_exits$$)::text),
  ('read end events', pg_temp.fr007_count($$SELECT count(*)::int FROM public.membership_end_events$$)::text),
  ('read release labels', pg_temp.fr007_count($$SELECT count(*)::int FROM public.release_labels$$)::text),
  ('insert release label', pg_temp.fr007_try($$INSERT INTO public.release_labels (artifact_ref, claim) VALUES ('fr007-anon', 'LOCAL_GREEN')$$)),
  ('delete config', pg_temp.fr007_try($$DELETE FROM public.tenant_config_versions$$))
) AS t(check_name, outcome);
RESET ROLE;

-- --------------------------------------------------------------------------
-- 4. Assertions (as the owner).
-- --------------------------------------------------------------------------
-- Reads: zero rows disclosed (0) or no privilege at all (-1).
SELECT ok(r.outcome IN ('0', '-1'), format('%s: %s discloses no row (got %s)', r.label, r.check_name, r.outcome))
  FROM fr007_results r WHERE r.check_name LIKE 'read %' ORDER BY r.label, r.check_name;

-- Inserts: refused by privilege or WITH CHECK, never written.
SELECT is(r.outcome, 'denied', format('%s: %s is refused', r.label, r.check_name))
  FROM fr007_results r WHERE r.check_name LIKE 'insert %' ORDER BY r.label, r.check_name;

-- Updates/deletes: no row is visible to change (0) or no privilege (denied).
SELECT ok(r.outcome IN ('0', 'denied'), format('%s: %s changes no row (got %s)', r.label, r.check_name, r.outcome))
  FROM fr007_results r WHERE r.check_name LIKE 'update %' OR r.check_name LIKE 'delete %' ORDER BY r.label, r.check_name;

SELECT is((SELECT count(*)::int FROM fr007_results), 40, 'every probe ran under its role');

-- Nothing the probes attempted landed or moved.
SELECT is((SELECT count(*)::int FROM public.tenant_config_versions WHERE key LIKE 'fr007.%'), 1, 'only the seeded config row exists, unchanged');
SELECT is((SELECT count(*)::int FROM public.release_labels WHERE artifact_ref LIKE 'fr007%'), 1, 'no release label was written by a non-bypass role');
SELECT is((SELECT claim FROM public.release_labels WHERE artifact_ref = 'fr007-artifact@0.0.0-local'), 'LOCAL_GREEN', 'the seeded label claim is unchanged');
SELECT is((SELECT count(*)::int FROM public.tenant_lifecycle_transitions WHERE tenant_id = 'a0000000-0000-4000-8000-00000000000a'), 1, 'no transition was written or deleted');
SELECT is((SELECT state FROM public.tenant_provisioning_intents WHERE intent_id = 'a2000000-0000-4000-8000-0000000000a2'), 'COMMITTED', 'the provisioning intent is unchanged');
SELECT is((SELECT count(*)::int FROM public.tenant_provisioning_intents WHERE tenant_id IS NULL), 0, 'no null-scope provisioning intent was written');

-- --------------------------------------------------------------------------
-- 5. FR-015 history guards hold even for the bypassing owner.
-- --------------------------------------------------------------------------
SELECT throws_ok(
  $$UPDATE public.tenant_lifecycle_transitions SET reason = 'rewritten' WHERE tenant_id = 'a0000000-0000-4000-8000-00000000000a'$$,
  '23514', 'domain_persistence.append_only', 'transition history refuses UPDATE');
SELECT throws_ok(
  $$DELETE FROM public.release_labels WHERE artifact_ref = 'fr007-artifact@0.0.0-local'$$,
  '23514', 'domain_persistence.append_only', 'release label history refuses DELETE');
SELECT throws_ok(
  $$UPDATE public.tenant_config_versions SET value = '{"v":2}' WHERE key = 'fr007.key'$$,
  '23514', 'domain_persistence.append_only', 'config versions refuse UPDATE (supersede with a new version)');
SELECT throws_ok(
  $$INSERT INTO public.release_labels (artifact_ref, claim, present_receipts) VALUES ('fr007-owner', 'RELEASE_READY', ARRAY['signing'])$$,
  '23514', NULL, 'FR-009: even the owner cannot store RELEASE_READY without all five receipts');

SELECT * FROM finish();
ROLLBACK;
