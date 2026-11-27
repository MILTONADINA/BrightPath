-- File name: supabase/migrations/20261112065504_01_custody_provider_attempts.sql
-- Feature 26 FR-003 (BP-AUDIT-ATOMICITY-001): durable pre-attempt facts for
-- irreversible provider requests, and the per-tenant capability halt that stops
-- new effects after a post-initiation audit failure.
-- Spec: features/feature-26-native-session-custody.md (FR-001, FR-003).
-- Additive only: no existing table or grant is changed.
BEGIN;

CREATE TABLE IF NOT EXISTS public.custody_provider_attempts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id          uuid NOT NULL,
  capability         varchar(128) NOT NULL CHECK (char_length(capability) > 0),
  intent_id          uuid NOT NULL,
  effect_id          varchar(128) NOT NULL CHECK (char_length(effect_id) > 0),
  status             varchar(32) NOT NULL CHECK (status IN (
    'RESERVED', 'INDETERMINATE', 'ACCEPTED', 'REJECTED'
  )),
  generation         integer NOT NULL DEFAULT 0 CHECK (generation >= 0),
  provider_reference varchar(255),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT custody_provider_attempts_school_fk FOREIGN KEY (school_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT custody_provider_attempts_effect_key UNIQUE (tenant_id, effect_id)
);

CREATE INDEX IF NOT EXISTS idx_custody_provider_attempts_scope_status
  ON public.custody_provider_attempts (tenant_id, school_id, status);
CREATE INDEX IF NOT EXISTS idx_custody_provider_attempts_intent
  ON public.custody_provider_attempts (tenant_id, intent_id);

-- A terminal outcome is never relabeled (FR-003): ACCEPTED/REJECTED rows are
-- immutable; non-terminal rows may only advance generation by one.
CREATE OR REPLACE FUNCTION public.custody_provider_attempts_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.status IN ('ACCEPTED', 'REJECTED') THEN
    RAISE EXCEPTION 'custody_provider_attempts: terminal attempt % is immutable', OLD.id
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.id <> OLD.id OR NEW.tenant_id <> OLD.tenant_id OR NEW.school_id <> OLD.school_id
     OR NEW.capability <> OLD.capability OR NEW.intent_id <> OLD.intent_id
     OR NEW.effect_id <> OLD.effect_id OR NEW.generation <> OLD.generation + 1 THEN
    RAISE EXCEPTION 'custody_provider_attempts: only status/reference may advance'
      USING ERRCODE = 'check_violation';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS custody_provider_attempts_guard ON public.custody_provider_attempts;
CREATE TRIGGER custody_provider_attempts_guard
  BEFORE UPDATE ON public.custody_provider_attempts
  FOR EACH ROW EXECUTE FUNCTION public.custody_provider_attempts_guard();

ALTER TABLE public.custody_provider_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS custody_provider_attempts_deny_direct ON public.custody_provider_attempts;
CREATE POLICY custody_provider_attempts_deny_direct ON public.custody_provider_attempts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Backend (service_role) inserts, reads and CAS-updates attempts; never deletes.
REVOKE ALL ON public.custody_provider_attempts FROM anon, authenticated;
REVOKE ALL ON public.custody_provider_attempts FROM service_role;
GRANT SELECT, INSERT, UPDATE ON public.custody_provider_attempts TO service_role;

CREATE TABLE IF NOT EXISTS public.custody_capability_effect_halts (
  tenant_id  uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  capability varchar(128) NOT NULL CHECK (char_length(capability) > 0),
  reason     varchar(64) NOT NULL CHECK (reason IN ('AUDIT_AFTER_INITIATION_FAILED')),
  halted_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, capability)
);

ALTER TABLE public.custody_capability_effect_halts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS custody_capability_effect_halts_deny_direct ON public.custody_capability_effect_halts;
CREATE POLICY custody_capability_effect_halts_deny_direct ON public.custody_capability_effect_halts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Backend sets and reads halts; clearing a halt is an operator action that is
-- not granted here (no DELETE) until its runbook/capability is specified.
REVOKE ALL ON public.custody_capability_effect_halts FROM anon, authenticated;
REVOKE ALL ON public.custody_capability_effect_halts FROM service_role;
GRANT SELECT, INSERT, UPDATE ON public.custody_capability_effect_halts TO service_role;

COMMIT;
