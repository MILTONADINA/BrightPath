-- Test-only stand-ins for the objects the lifecycle migration builds on. The
-- chain proof replays the real chain; this copy lets Jest run the real SQL.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE TABLE public.tenants (id uuid PRIMARY KEY);
CREATE TABLE public.audit_logs (
  tenant_id uuid NOT NULL, user_id uuid, action text, resource_type text,
  resource_id uuid, changes jsonb, status text
);
CREATE TABLE public.tenant_cancellation_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  version integer NOT NULL CHECK (version > 0),
  notice_period_days integer NOT NULL,
  appeal_period_days integer NOT NULL,
  reactivation_window_days integer NOT NULL,
  retained_paths text[] NOT NULL,
  source_ref varchar(200) NOT NULL,
  state varchar(16) NOT NULL,
  approved_by uuid,
  approved_at timestamptz,
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, version),
  CHECK (valid_to IS NULL OR valid_to > valid_from)
);
CREATE TABLE public.subscription_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants (id),
  policy_version integer NOT NULL,
  grace_period_hours integer,
  notice_hours integer,
  appeal_window_hours integer,
  skew_tolerance_seconds integer NOT NULL,
  outage_rule varchar(16),
  allows_immediate_cancel boolean NOT NULL,
  minimum_rights jsonb NOT NULL,
  effective_at timestamptz NOT NULL,
  reason varchar(500) NOT NULL,
  supersedes uuid,
  approved_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (tenant_id, policy_version)
);
