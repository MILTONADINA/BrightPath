-- Feature 36 tenancy lifecycle, round 2 (features/feature-36-tenancy-lifecycle.md).
-- One migration for the round; sections follow the row groups:
--   1. FR-003 authority generations
--   2. FR-010/FR-018/FR-023 suspensions, cancellations, indeterminate effects
--   3. FR-015/FR-017 school moves and staff transfers
--   4. FR-024/FR-021/FR-019 slug claims, domain claims, deletion plans
-- Additive only. Static per-table RLS with restrictive deny-direct policies.
-- Depends on 20261110185732_36_tenancy_lifecycle.sql.

-- ===== Section 1: authority generations (FR-003) =====
-- Feature 36 FR-003 (BP-REVOCATION-001): durable authority generations
-- (features/feature-36-tenancy-lifecycle.md, Data Model row authority_generations).
-- One row per tenant (subject_kind 'tenant', subject_id = tenant_id) and one per
-- principal inside a tenant. Bumped by the backend in the same transaction as
-- every revocation or narrowing. Generations only rise: UPDATE may only
-- increase, and DELETE / TRUNCATE are refused, so restoring an older backup can
-- never resurrect withdrawn authority. Additive only.
-- Backend Prisma (service_role) is the only writer; direct client access is
-- denied by a restrictive policy.

CREATE TABLE IF NOT EXISTS public.authority_generations (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  subject_kind varchar(16) NOT NULL CHECK (subject_kind IN ('tenant', 'principal')),
  subject_id uuid NOT NULL,
  generation bigint NOT NULL CHECK (generation >= 1),
  last_reason varchar(32) NOT NULL CHECK (last_reason IN (
    'ROLE', 'ASSIGNMENT', 'LEARNER_RELATIONSHIP', 'SUBSCRIPTION',
    'MFA_ELEVATION', 'SCHOOL_SCOPE', 'PROFILE_PERMISSION', 'TENANT_RESTRICTION'
  )),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT authority_generations_pkey PRIMARY KEY (tenant_id, subject_kind, subject_id),
  CONSTRAINT authority_generations_tenant_subject
    CHECK (subject_kind <> 'tenant' OR subject_id = tenant_id)
);

CREATE OR REPLACE FUNCTION public.authority_generations_monotonic_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' OR TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'authority generations are never deleted'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.tenant_id <> OLD.tenant_id
     OR NEW.subject_kind <> OLD.subject_kind
     OR NEW.subject_id <> OLD.subject_id THEN
    RAISE EXCEPTION 'authority generation identity is immutable'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.generation <= OLD.generation THEN
    RAISE EXCEPTION 'authority generation may not decrease'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER authority_generations_monotonic
  BEFORE UPDATE OR DELETE ON public.authority_generations
  FOR EACH ROW EXECUTE FUNCTION public.authority_generations_monotonic_guard();
CREATE TRIGGER authority_generations_no_truncate
  BEFORE TRUNCATE ON public.authority_generations
  FOR EACH STATEMENT EXECUTE FUNCTION public.authority_generations_monotonic_guard();

-- RLS on, direct client access denied (static).
ALTER TABLE public.authority_generations ENABLE ROW LEVEL SECURITY;
CREATE POLICY authority_generations_deny_direct ON public.authority_generations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.authority_generations FROM anon, authenticated;
