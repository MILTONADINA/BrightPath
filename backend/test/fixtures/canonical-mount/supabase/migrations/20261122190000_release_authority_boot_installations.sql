-- ====================================================================
-- ADR-007 RELEASE-AUTH-AC-012: durable boot-installation record
-- (Boot-installation receipt contract BR-15, BR-18, BR-21; CTO decisions
-- D-AC12-3, D-AC12-5, D-AC12-8).
--
--   release_authority_boot_installations  append-only verified boot-installation
--                                         receipts per deployment target
--
-- Scope classes (scripts/check-migration-review.mjs):
--   release_authority_boot_installations CONTROL_PLANE  owner: release authority; backend boot installation only, no tenant route
-- history: release_authority_boot_installations
--
-- Restore path: the table, its functions and triggers are new and additive;
-- nothing existing is altered. Forward recovery is a new migration; rows are
-- append-only, so a superseded installation is followed by a higher version,
-- never edited or deleted.
--
-- Catalogue class: PLATFORM_CONTROL_PLANE (closed class,
-- scripts/migration-rls-control-plane-allowlist.json). No tenant_id: a boot
-- policy is installed per server-derived deployment-target key (Vercel
-- project/environment or self-hosted instance, ADR-009), never per tenant.
-- Only the backend (service_role) reads and inserts; anon/authenticated have
-- no authority. No runtime role may UPDATE, DELETE or TRUNCATE (BR-21).
--
-- Genesis is 0 (no row for the target). The highest anti_rollback_version for
-- a target is the durable highest-installed record; a new row must be
-- strictly higher (D-AC12-5). The backend verifies and records a receipt in
-- one serializable transaction; this trigger is the database backstop and
-- serializes concurrent inserts for one target with a transaction lock.
-- Nothing here installs a real policy or trusts a key: production remains
-- UNINSTALLED until the owner acts (BR-22..24).
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.release_authority_boot_installations (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_key             text NOT NULL CHECK (char_length(target_key) BETWEEN 1 AND 200),
  anti_rollback_version  bigint NOT NULL CHECK (anti_rollback_version >= 1),
  idempotency_key        text NOT NULL UNIQUE CHECK (char_length(idempotency_key) BETWEEN 1 AND 160),
  receipt_digest         text NOT NULL UNIQUE CHECK (receipt_digest ~ '^sha256:[0-9a-f]{64}$'),
  boot_policy_digest     text NOT NULL CHECK (boot_policy_digest ~ '^sha256:[0-9a-f]{64}$'),
  root_key_id            text NOT NULL CHECK (char_length(root_key_id) BETWEEN 1 AND 160),
  installed_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT release_authority_boot_installations_target_version_key UNIQUE (target_key, anti_rollback_version)
);

CREATE OR REPLACE FUNCTION public.bp_release_authority_boot_installation_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  highest bigint;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('release_authority_boot:' || NEW.target_key));
  SELECT COALESCE(max(anti_rollback_version), 0) INTO highest
    FROM public.release_authority_boot_installations
   WHERE target_key = NEW.target_key;
  IF NEW.anti_rollback_version <= highest THEN
    RAISE EXCEPTION 'release_authority.boot_installation_not_monotonic' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.bp_release_authority_boot_installation_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'release_authority.append_only:%', TG_TABLE_NAME USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS release_authority_boot_installations_monotonic ON public.release_authority_boot_installations;
CREATE TRIGGER release_authority_boot_installations_monotonic
  BEFORE INSERT ON public.release_authority_boot_installations
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_boot_installation_guard();
DROP TRIGGER IF EXISTS release_authority_boot_installations_immutable ON public.release_authority_boot_installations;
CREATE TRIGGER release_authority_boot_installations_immutable
  BEFORE UPDATE OR DELETE ON public.release_authority_boot_installations
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_boot_installation_append_only();
DROP TRIGGER IF EXISTS release_authority_boot_installations_no_truncate ON public.release_authority_boot_installations;
CREATE TRIGGER release_authority_boot_installations_no_truncate
  BEFORE TRUNCATE ON public.release_authority_boot_installations
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_authority_boot_installation_append_only();

ALTER TABLE public.release_authority_boot_installations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS release_authority_boot_installations_deny_direct ON public.release_authority_boot_installations;
CREATE POLICY release_authority_boot_installations_deny_direct ON public.release_authority_boot_installations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.release_authority_boot_installations FROM PUBLIC, anon, authenticated, service_role;
-- Exactly what ReleaseAuthorityBootInstallationStore needs: read and append.
GRANT SELECT, INSERT ON public.release_authority_boot_installations TO service_role;
REVOKE ALL ON FUNCTION public.bp_release_authority_boot_installation_guard() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_release_authority_boot_installation_append_only() FROM PUBLIC, anon, authenticated;
