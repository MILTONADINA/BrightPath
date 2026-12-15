-- TEST support (ADR-007 Amendment 4 release-control runtime). Modelled
-- stand-ins for the tables the release-control session source, the step-up
-- and the release-owner grant read and write, with exactly the columns the
-- backend reads. The constraints and triggers under test are NOT modelled
-- here: release-authority-pglite.server.mjs applies the repository's own
-- migrations on top (session_elevations, the release-owner role, the
-- platform-grant revocation guard).
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  status text,
  archived_at timestamptz,
  -- INV-AUTHZ-172/174: the platform principal mirror and platform-grant
  -- issuance read these.
  tenant_id uuid,
  email text
);
-- INV-AUTHZ-172: the tenant-less users mirror the bootstrap writes. Every
-- scalar column of the real public.users (Prisma's create sends the defaulted
-- ones too), with its types, defaults and the unique e-mail.
CREATE TABLE public.users (
  id uuid PRIMARY KEY,
  tenant_id uuid,
  email varchar(255) NOT NULL UNIQUE,
  phone varchar(20),
  first_name varchar(100) NOT NULL,
  last_name varchar(100) NOT NULL,
  preferred_name varchar(100),
  avatar_url text,
  status varchar(50) NOT NULL DEFAULT 'active',
  email_verified_at timestamptz(6),
  phone_verified_at timestamptz(6),
  last_login_at timestamptz(6),
  two_factor_enabled boolean NOT NULL DEFAULT false,
  preferred_language varchar(10) NOT NULL DEFAULT 'en',
  timezone varchar(100),
  settings jsonb DEFAULT '{}',
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  deleted_at timestamptz(6)
);
CREATE TABLE public.access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  scope_kind varchar(16) NOT NULL,
  organization_id uuid,
  principal_id uuid NOT NULL,
  operations text[] NOT NULL,
  purposes text[] NOT NULL DEFAULT '{}',
  forbidden_purposes text[] NOT NULL DEFAULT '{}',
  delegable boolean NOT NULL DEFAULT false,
  mfa_condition varchar(16) NOT NULL DEFAULT 'NONE',
  effective_from timestamptz NOT NULL,
  effective_to timestamptz,
  status varchar(16) NOT NULL,
  version integer NOT NULL DEFAULT 1,
  parent_grant_id uuid,
  granted_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  grant_key varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  role varchar(32),
  CONSTRAINT access_grants_tenant_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE TABLE public.access_grant_revocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  grant_id uuid NOT NULL
);
CREATE TABLE public.control_plane_audit_facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action varchar(64) NOT NULL,
  resource_type varchar(64) NOT NULL,
  resource_id uuid,
  outcome_code varchar(64) NOT NULL,
  actor_id uuid,
  details jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.bff_session_principals (
  user_id uuid PRIMARY KEY,
  epoch integer NOT NULL DEFAULT 0
);
-- The immutable-session snapshot trigger reads these four authority columns.
-- Its implementation is applied from the real INV-SEC-166 migration below.
CREATE TABLE public.authority_generations (
  tenant_id uuid NOT NULL,
  subject_kind varchar(16) NOT NULL,
  subject_id uuid NOT NULL,
  generation bigint NOT NULL,
  PRIMARY KEY (tenant_id, subject_kind, subject_id)
);
CREATE TABLE public.bff_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.bff_session_principals (user_id),
  scope text NOT NULL,
  tenant_id uuid,
  principal_epoch integer NOT NULL,
  handle_hash text NOT NULL UNIQUE,
  credential_envelope text,
  generation integer NOT NULL DEFAULT 0,
  state text NOT NULL DEFAULT 'ACTIVE',
  refresh_attempt uuid,
  refresh_deadline timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  idle_expires_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  terminal_at timestamptz
);
CREATE TABLE public.mfa_factor_bindings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  provider_factor_id text NOT NULL,
  status text NOT NULL,
  factor_version integer NOT NULL DEFAULT 0,
  enrolment_session_id uuid NOT NULL,
  enrolment_generation integer NOT NULL,
  enrolment_handle_digest text NOT NULL,
  enrolment_tenant_id uuid,
  replaces_binding_id uuid,
  enrol_intent_id uuid,
  last_verified_step bigint,
  pending_expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  activated_at timestamptz,
  ended_at timestamptz
);
-- Mirrors supabase/migrations/20261210144500_first_operator_factor_binding.sql (INV-AUTHZ-151):
-- bootstrap provenance, relaxed enrolment columns, the provenance shape CHECK and one bootstrap row.
ALTER TABLE public.mfa_factor_bindings
  ADD COLUMN provenance text NOT NULL DEFAULT 'BROWSER_ENROLMENT',
  ALTER COLUMN enrolment_session_id DROP NOT NULL,
  ALTER COLUMN enrolment_generation DROP NOT NULL,
  ALTER COLUMN enrolment_handle_digest DROP NOT NULL,
  ALTER COLUMN pending_expires_at DROP NOT NULL;
ALTER TABLE public.mfa_factor_bindings ADD CONSTRAINT mfa_factor_bindings_provenance_shape CHECK (
  (provenance = 'BROWSER_ENROLMENT'
    AND enrolment_session_id IS NOT NULL
    AND enrolment_generation IS NOT NULL
    AND enrolment_handle_digest IS NOT NULL
    AND pending_expires_at IS NOT NULL)
  OR
  (provenance = 'BOOTSTRAP'
    AND status IN ('ACTIVE', 'REPLACED', 'ABANDONED')
    AND activated_at IS NOT NULL
    AND enrolment_session_id IS NULL
    AND enrolment_generation IS NULL
    AND enrolment_handle_digest IS NULL
    AND enrolment_tenant_id IS NULL
    AND enrol_intent_id IS NULL
    AND replaces_binding_id IS NULL
    AND pending_expires_at IS NULL)
);
-- One bootstrap provenance row per target, including after retirement.
CREATE UNIQUE INDEX mfa_factor_bindings_one_bootstrap
  ON public.mfa_factor_bindings (provenance) WHERE provenance = 'BOOTSTRAP';
