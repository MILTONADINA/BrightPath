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

-- ===== Section 2: suspensions, cancellations, indeterminate effects (FR-010, FR-018, FR-023) =====
-- Feature 36 tenancy lifecycle, group g2 (features/feature-36-tenancy-lifecycle.md):
-- FR-010 entitlement suspensions + the versioned entitlement-operation map;
-- FR-018 cancellation policies (counsel, O-36-1), cancellations and their
-- append-only facts; FR-023 indeterminate markers for provider effects already
-- initiated at a boundary. Additive only: no existing table, column or default
-- changes, no default policy or map row. Nothing here cascades on delete.
-- Backend Prisma (service_role) is the only writer; direct client access is
-- denied by restrictive policies on every new table (static, per table).
--
-- Closed catalogue class: entitlement_operation_maps is PLATFORM_CATALOGUE
-- (operation vocabulary, no tenant data, server-selected by approved version,
-- operator-written only). Every other table is tenant-scoped and carries
-- tenant_id. None is school-scoped (control-plane facts, no school content).
-- Depends on 20261110185732_36_tenancy_lifecycle.sql for
-- public.tenancy_lifecycle_append_only_guard().

CREATE OR REPLACE FUNCTION public.tenancy_lifecycle_no_delete_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'tenancy lifecycle records are never deleted'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TABLE IF NOT EXISTS public.entitlement_operation_maps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  map_version integer NOT NULL CHECK (map_version > 0),
  entitlement_key varchar(100) NOT NULL CHECK (entitlement_key ~ '^[a-z0-9][a-z0-9._-]{0,99}$'),
  operation_id varchar(128) NOT NULL CHECK (operation_id ~ '^[A-Z][A-Z0-9_]{1,127}$'),
  state varchar(16) NOT NULL CHECK (state IN ('draft', 'approved', 'retired')),
  source_ref varchar(200) NOT NULL,
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entitlement_operation_maps_entry_key UNIQUE (map_version, entitlement_key, operation_id),
  CONSTRAINT entitlement_operation_maps_approval CHECK (
    state = 'draft' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS idx_entitlement_operation_maps_version_state
  ON public.entitlement_operation_maps (map_version, state, entitlement_key);

CREATE TABLE IF NOT EXISTS public.entitlement_suspensions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  subscription_id uuid NOT NULL REFERENCES public.tenant_subscription(id) ON DELETE RESTRICT,
  state varchar(16) NOT NULL CHECK (state IN ('in_force', 'lifted', 'cancelled')),
  entitlement_keys text[] NOT NULL CHECK (cardinality(entitlement_keys) BETWEEN 1 AND 50),
  mapped_operations text[] NOT NULL CHECK (cardinality(mapped_operations) >= 1),
  map_version integer NOT NULL CHECK (map_version > 0),
  effective_at timestamptz NOT NULL,
  reason text NOT NULL CHECK (length(reason) BETWEEN 3 AND 500),
  suspended_by uuid NOT NULL,
  lift_effective_at timestamptz,
  lift_reason text CHECK (lift_reason IS NULL OR length(lift_reason) BETWEEN 3 AND 500),
  lifted_by uuid,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entitlement_suspensions_lift_complete CHECK (
    (state = 'in_force' AND lift_effective_at IS NULL AND lifted_by IS NULL)
    OR (state <> 'in_force' AND lift_effective_at IS NOT NULL AND lifted_by IS NOT NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS entitlement_suspensions_one_in_force
  ON public.entitlement_suspensions (tenant_id, subscription_id) WHERE state = 'in_force';
CREATE INDEX IF NOT EXISTS idx_entitlement_suspensions_tenant_state
  ON public.entitlement_suspensions (tenant_id, state, effective_at DESC);

CREATE TABLE IF NOT EXISTS public.entitlement_suspension_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  subscription_id uuid NOT NULL REFERENCES public.tenant_subscription(id) ON DELETE RESTRICT,
  suspension_id uuid NOT NULL REFERENCES public.entitlement_suspensions(id) ON DELETE RESTRICT,
  transition varchar(16) NOT NULL CHECK (transition IN ('suspend', 'lift')),
  effective_at timestamptz NOT NULL,
  reason text NOT NULL,
  actor_id uuid NOT NULL,
  intent_id varchar(128) NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  request_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entitlement_suspension_events_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_entitlement_suspension_events_timeline
  ON public.entitlement_suspension_events (tenant_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.tenant_cancellation_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version > 0),
  notice_period_days integer NOT NULL CHECK (notice_period_days >= 0),
  appeal_period_days integer NOT NULL CHECK (appeal_period_days >= 0),
  reactivation_window_days integer NOT NULL CHECK (reactivation_window_days >= 0),
  retained_paths text[] NOT NULL,
  source_ref varchar(200) NOT NULL,
  state varchar(16) NOT NULL CHECK (state IN ('draft', 'approved', 'retired')),
  approved_by uuid,
  approved_at timestamptz,
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_cancellation_policies_version_key UNIQUE (tenant_id, version),
  CONSTRAINT tenant_cancellation_policies_window CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT tenant_cancellation_policies_retained_closed CHECK (
    retained_paths <@ ARRAY['security', 'rights', 'billing_dispute', 'export',
      'reconciliation', 'recovery', 'safety']::text[]
  ),
  CONSTRAINT tenant_cancellation_policies_approval CHECK (
    state = 'draft' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.tenant_cancellations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  subscription_id uuid NOT NULL REFERENCES public.tenant_subscription(id) ON DELETE RESTRICT,
  policy_id uuid NOT NULL REFERENCES public.tenant_cancellation_policies(id) ON DELETE RESTRICT,
  policy_version integer NOT NULL,
  state varchar(16) NOT NULL CHECK (state IN ('scheduled', 'withdrawn')),
  requested_at timestamptz NOT NULL,
  notice_ends_at timestamptz NOT NULL,
  appeal_ends_at timestamptz NOT NULL,
  effective_at timestamptz NOT NULL,
  reactivation_eligible_until timestamptz NOT NULL,
  retained_paths text[] NOT NULL,
  billing_stop_state varchar(16) NOT NULL
    CHECK (billing_stop_state IN ('pending', 'stopped', 'indeterminate')),
  billing_stop_effect_id uuid NOT NULL,
  billing_stop_ref varchar(200),
  billing_stop_attempts integer NOT NULL DEFAULT 0 CHECK (billing_stop_attempts >= 0),
  reason text NOT NULL CHECK (length(reason) BETWEEN 3 AND 500),
  requested_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  request_digest varchar(64) NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_cancellations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tenant_cancellations_effect_key UNIQUE (billing_stop_effect_id),
  CONSTRAINT tenant_cancellations_schedule CHECK (
    effective_at >= notice_ends_at AND effective_at >= appeal_ends_at
    AND reactivation_eligible_until >= effective_at
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS tenant_cancellations_one_scheduled
  ON public.tenant_cancellations (tenant_id) WHERE state = 'scheduled';

CREATE TABLE IF NOT EXISTS public.tenant_cancellation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  cancellation_id uuid NOT NULL REFERENCES public.tenant_cancellations(id) ON DELETE RESTRICT,
  fact varchar(32) NOT NULL CHECK (fact IN ('requested', 'billing_stop_pending',
    'billing_stop_stopped', 'billing_stop_indeterminate')),
  actor_id uuid,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tenant_cancellation_events_timeline
  ON public.tenant_cancellation_events (tenant_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.lifecycle_indeterminate_effects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  boundary_kind varchar(16) NOT NULL
    CHECK (boundary_kind IN ('restriction', 'suspension', 'cancellation')),
  boundary_id uuid NOT NULL,
  effect_ref varchar(200) NOT NULL,
  effect_class varchar(64) NOT NULL,
  state varchar(16) NOT NULL CHECK (state IN ('indeterminate', 'reconciled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lifecycle_indeterminate_effects_ref_key UNIQUE (tenant_id, effect_ref)
);

-- Keyset index for the US-36.3 timeline over the FR-022 facts (additive).
CREATE INDEX IF NOT EXISTS idx_tenant_restriction_events_timeline
  ON public.tenant_restriction_events (tenant_id, created_at DESC, id DESC);

-- Append-only facts: any UPDATE or DELETE is refused.
CREATE TRIGGER entitlement_suspension_events_append_only
  BEFORE UPDATE OR DELETE ON public.entitlement_suspension_events
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();
CREATE TRIGGER tenant_cancellation_events_append_only
  BEFORE UPDATE OR DELETE ON public.tenant_cancellation_events
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();

-- Windows, policies, cancellations, maps and markers move state but are never deleted.
CREATE TRIGGER entitlement_suspensions_no_delete
  BEFORE DELETE ON public.entitlement_suspensions
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_no_delete_guard();
CREATE TRIGGER entitlement_operation_maps_no_delete
  BEFORE DELETE ON public.entitlement_operation_maps
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_no_delete_guard();
CREATE TRIGGER tenant_cancellation_policies_no_delete
  BEFORE DELETE ON public.tenant_cancellation_policies
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_no_delete_guard();
CREATE TRIGGER tenant_cancellations_no_delete
  BEFORE DELETE ON public.tenant_cancellations
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_no_delete_guard();
CREATE TRIGGER lifecycle_indeterminate_effects_no_delete
  BEFORE DELETE ON public.lifecycle_indeterminate_effects
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_no_delete_guard();

-- RLS on, direct client access denied (static, per table).
ALTER TABLE public.entitlement_operation_maps ENABLE ROW LEVEL SECURITY;
CREATE POLICY entitlement_operation_maps_deny_direct ON public.entitlement_operation_maps
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.entitlement_suspensions ENABLE ROW LEVEL SECURITY;
CREATE POLICY entitlement_suspensions_deny_direct ON public.entitlement_suspensions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.entitlement_suspension_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY entitlement_suspension_events_deny_direct ON public.entitlement_suspension_events
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.tenant_cancellation_policies ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_cancellation_policies_deny_direct ON public.tenant_cancellation_policies
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.tenant_cancellations ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_cancellations_deny_direct ON public.tenant_cancellations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.tenant_cancellation_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_cancellation_events_deny_direct ON public.tenant_cancellation_events
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.lifecycle_indeterminate_effects ENABLE ROW LEVEL SECURITY;
CREATE POLICY lifecycle_indeterminate_effects_deny_direct ON public.lifecycle_indeterminate_effects
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.entitlement_operation_maps, public.entitlement_suspensions,
  public.entitlement_suspension_events, public.tenant_cancellation_policies,
  public.tenant_cancellations, public.tenant_cancellation_events,
  public.lifecycle_indeterminate_effects FROM anon, authenticated;

-- ===== Section 3: school moves and staff transfers (FR-015, FR-017) =====
-- Feature 36 FR-015 (BP-SCHOOL-MOVE-001) and FR-017
-- (BP-STAFF-SCHOOL-TRANSFER-001): append-only school move facts, attributable
-- staff transfer transitions and effective-dated staff assignment history.
-- Every table is tenant-scoped (tenant_id) with same-tenant composite foreign
-- keys to the ADR-006 leaf organization. RLS is enabled per table with a
-- static deny-direct policy: these rows are written and read only by the
-- NestJS backend (service_role, which bypasses RLS and predicates scope
-- explicitly).

-- Same-scope composite FK targets (idempotent; organizations already carries
-- this identity in earlier migrations).
CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_tenant_identity
  ON public.staff (tenant_id, id);

CREATE TABLE IF NOT EXISTS public.school_moves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  from_parent_id uuid NOT NULL,
  to_parent_id uuid NOT NULL,
  reason text NOT NULL CHECK (length(reason) BETWEEN 3 AND 500),
  intent_id varchar(128) NOT NULL,
  request_digest varchar(64) NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT school_moves_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT school_moves_distinct_parents CHECK (from_parent_id <> to_parent_id),
  CONSTRAINT school_moves_leaf_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT school_moves_from_parent_fkey FOREIGN KEY (tenant_id, from_parent_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT school_moves_to_parent_fkey FOREIGN KEY (tenant_id, to_parent_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_school_moves_scope
  ON public.school_moves (tenant_id, organization_id, created_at);

CREATE TABLE IF NOT EXISTS public.staff_school_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL,
  from_organization_id uuid NOT NULL,
  to_organization_id uuid NOT NULL,
  effective_at timestamptz NOT NULL,
  reason text NOT NULL CHECK (length(reason) BETWEEN 3 AND 500),
  intent_id varchar(128) NOT NULL,
  request_digest varchar(64) NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT staff_school_transfers_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT staff_school_transfers_distinct_schools
    CHECK (from_organization_id <> to_organization_id),
  CONSTRAINT staff_school_transfers_staff_fkey FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT staff_school_transfers_from_fkey FOREIGN KEY (tenant_id, from_organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT staff_school_transfers_to_fkey FOREIGN KEY (tenant_id, to_organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_staff_school_transfers_staff
  ON public.staff_school_transfers (tenant_id, staff_id, effective_at);
CREATE INDEX IF NOT EXISTS idx_staff_school_transfers_from
  ON public.staff_school_transfers (tenant_id, from_organization_id);
CREATE INDEX IF NOT EXISTS idx_staff_school_transfers_to
  ON public.staff_school_transfers (tenant_id, to_organization_id);

CREATE TABLE IF NOT EXISTS public.staff_school_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  -- NULL start = the assignment predates recorded history (never guessed).
  effective_from timestamptz,
  effective_to timestamptz,
  opened_by_transfer_id uuid REFERENCES public.staff_school_transfers(id) ON DELETE RESTRICT,
  closed_by_transfer_id uuid REFERENCES public.staff_school_transfers(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT staff_school_assignments_period CHECK (
    effective_from IS NULL OR effective_to IS NULL OR effective_to >= effective_from
  ),
  CONSTRAINT staff_school_assignments_closed_by_transfer CHECK (
    (effective_to IS NULL) = (closed_by_transfer_id IS NULL)
  ),
  CONSTRAINT staff_school_assignments_staff_fkey FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT staff_school_assignments_org_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT
);
-- At most one open assignment per staff member per tenant.
CREATE UNIQUE INDEX IF NOT EXISTS staff_school_assignments_one_open
  ON public.staff_school_assignments (tenant_id, staff_id)
  WHERE effective_to IS NULL;
CREATE INDEX IF NOT EXISTS idx_staff_school_assignments_scope
  ON public.staff_school_assignments (tenant_id, organization_id);

-- Append-only facts (reuses the feature 36 guard from 20261110185732).
CREATE TRIGGER school_moves_append_only
  BEFORE UPDATE OR DELETE ON public.school_moves
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();
CREATE TRIGGER staff_school_transfers_append_only
  BEFORE UPDATE OR DELETE ON public.staff_school_transfers
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();

-- Assignment history is close-only: the one permitted change sets the end of
-- an open row; nothing else is ever overwritten and rows are never deleted.
CREATE OR REPLACE FUNCTION public.staff_school_assignments_close_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'staff assignment history is retained'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.effective_to IS NOT NULL
     OR NEW.effective_to IS NULL
     OR NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.staff_id IS DISTINCT FROM OLD.staff_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.effective_from IS DISTINCT FROM OLD.effective_from
     OR NEW.opened_by_transfer_id IS DISTINCT FROM OLD.opened_by_transfer_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'staff assignment history can only be closed'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.staff_school_assignments_close_only_guard() FROM PUBLIC;

CREATE TRIGGER staff_school_assignments_close_only
  BEFORE UPDATE OR DELETE ON public.staff_school_assignments
  FOR EACH ROW EXECUTE FUNCTION public.staff_school_assignments_close_only_guard();

-- RLS on, direct client access denied (static, per table).
ALTER TABLE public.school_moves ENABLE ROW LEVEL SECURITY;
CREATE POLICY school_moves_deny_direct ON public.school_moves
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.staff_school_transfers ENABLE ROW LEVEL SECURITY;
CREATE POLICY staff_school_transfers_deny_direct ON public.staff_school_transfers
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.staff_school_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY staff_school_assignments_deny_direct ON public.staff_school_assignments
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.school_moves FROM anon, authenticated;
REVOKE ALL ON public.staff_school_transfers FROM anon, authenticated;
REVOKE ALL ON public.staff_school_assignments FROM anon, authenticated;

-- ===== Section 4: slug claims, domain claims, deletion plans (FR-024, FR-021, FR-019/FR-020) =====
-- Feature 36 tenancy lifecycle, group g4 (features/feature-36-tenancy-lifecycle.md):
-- FR-024 tenant slug claims, FR-021 tenant domain claims, FR-019/FR-020 tenant
-- deletion plans (dry-run first; execution not admitted in FIRST_SCHOOL_PORTAL_V1).
-- Additive only. The namespaces are arbitrated by partial unique indexes, never
-- by an application find-then-suffix. Backend Prisma (service_role) is the only
-- writer; direct client access is denied by static restrictive policies.
-- Depends on public.tenancy_lifecycle_append_only_guard() from
-- 20261110185732_36_tenancy_lifecycle.sql.

-- Row deletes are refused by public.tenancy_lifecycle_no_delete_guard() (section 2).

-- A plan item keeps its inventory identity; a purged outcome is final.
CREATE OR REPLACE FUNCTION public.tenant_deletion_plan_items_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.plan_id <> OLD.plan_id OR NEW.tenant_id <> OLD.tenant_id
     OR NEW.data_class <> OLD.data_class OR NEW.store <> OLD.store
     OR NEW.planned_action <> OLD.planned_action
     OR NEW.irreversible_omission IS DISTINCT FROM OLD.irreversible_omission
     OR (OLD.outcome = 'purged' AND NEW.outcome <> 'purged') THEN
    RAISE EXCEPTION 'deletion plan inventory is immutable'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.tenant_slug_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  slug varchar(63) NOT NULL CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$'),
  state varchar(16) NOT NULL CHECK (state IN ('reserved', 'confirmed', 'released', 'expired')),
  expires_at timestamptz,
  confirmed_at timestamptz,
  released_at timestamptz,
  claimed_by uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_slug_claims_reserved_expires CHECK (state <> 'reserved' OR expires_at IS NOT NULL),
  CONSTRAINT tenant_slug_claims_confirmed_at CHECK (state <> 'confirmed' OR confirmed_at IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS tenant_slug_claims_live_slug
  ON public.tenant_slug_claims (slug) WHERE state IN ('reserved', 'confirmed');
CREATE UNIQUE INDEX IF NOT EXISTS tenant_slug_claims_live_tenant
  ON public.tenant_slug_claims (tenant_id) WHERE state IN ('reserved', 'confirmed');
CREATE INDEX IF NOT EXISTS tenant_slug_claims_tenant_idx
  ON public.tenant_slug_claims (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.tenant_domain_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  domain varchar(253) NOT NULL CHECK (domain = lower(domain) AND domain !~ 'xn--'),
  state varchar(16) NOT NULL CHECK (state IN ('pending', 'verified', 'removed')),
  challenge_ref varchar(256),
  challenge_issued_at timestamptz,
  challenge_expires_at timestamptz,
  proof_ref varchar(256),
  verified_at timestamptz,
  removed_at timestamptz,
  removal_reason text CHECK (removal_reason IS NULL OR length(removal_reason) BETWEEN 3 AND 500),
  claimed_by uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_domain_claims_verified_proof CHECK (
    state <> 'verified' OR (proof_ref IS NOT NULL AND verified_at IS NOT NULL)
  ),
  CONSTRAINT tenant_domain_claims_removed_at CHECK (state <> 'removed' OR removed_at IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS tenant_domain_claims_live_domain
  ON public.tenant_domain_claims (domain) WHERE state IN ('pending', 'verified');
-- A provider observation is consumed once: a replayed proof cannot bind twice.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_domain_claims_proof_ref_key
  ON public.tenant_domain_claims (proof_ref);
CREATE INDEX IF NOT EXISTS tenant_domain_claims_tenant_idx
  ON public.tenant_domain_claims (tenant_id, created_at DESC);

-- Append-only transition facts; also the intent idempotency record.
CREATE TABLE IF NOT EXISTS public.tenant_claim_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  claim_kind varchar(8) NOT NULL CHECK (claim_kind IN ('slug', 'domain')),
  claim_id uuid NOT NULL,
  transition varchar(16) NOT NULL
    CHECK (transition IN ('reserve', 'confirm', 'release', 'request', 'verify', 'rotate', 'remove')),
  intent_id varchar(128) NOT NULL,
  request_digest char(64) NOT NULL,
  actor_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_claim_events_tenant_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS tenant_claim_events_claim_idx
  ON public.tenant_claim_events (tenant_id, claim_kind, claim_id, created_at);

CREATE TABLE IF NOT EXISTS public.tenant_deletion_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  intent_id varchar(128) NOT NULL,
  request_digest char(64) NOT NULL,
  jurisdiction char(2) NOT NULL CHECK (jurisdiction ~ '^[A-Z]{2}$'),
  state varchar(16) NOT NULL CHECK (state IN ('dry_run', 'executing', 'partial', 'completed')),
  purge_permitted boolean NOT NULL,
  policy_ref varchar(256),
  policy_version varchar(64),
  holds_status varchar(8) NOT NULL CHECK (holds_status IN ('known', 'unknown')),
  reason text NOT NULL CHECK (length(reason) BETWEEN 3 AND 500),
  requested_by uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_deletion_plans_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tenant_deletion_plans_id_tenant_key UNIQUE (id, tenant_id),
  -- No counsel policy row: the plan can never purge (LB-08-RETENTION).
  CONSTRAINT tenant_deletion_plans_policy_for_purge CHECK (
    NOT purge_permitted OR (policy_ref IS NOT NULL AND policy_version IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.tenant_deletion_plan_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  data_class varchar(128) NOT NULL,
  store varchar(16) NOT NULL CHECK (store IN (
    'auth', 'database', 'storage', 'search', 'event', 'job', 'cache', 'device', 'provider', 'backup'
  )),
  planned_action varchar(32) NOT NULL CHECK (planned_action IN (
    'retain_legal_hold', 'retain_immutable_history', 'retain_no_policy', 'retain_policy', 'purge'
  )),
  outcome varchar(16) NOT NULL CHECK (outcome IN (
    'not_started', 'retained', 'held', 'purged', 'failed', 'indeterminate'
  )),
  hold_ref varchar(256),
  irreversible_omission text,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_attempt_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_deletion_plan_items_plan_fk FOREIGN KEY (plan_id, tenant_id)
    REFERENCES public.tenant_deletion_plans (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tenant_deletion_plan_items_inventory_key UNIQUE (plan_id, store, data_class),
  -- Only a purge item can ever be purged.
  CONSTRAINT tenant_deletion_plan_items_purge_only CHECK (outcome <> 'purged' OR planned_action = 'purge')
);
CREATE INDEX IF NOT EXISTS tenant_deletion_plan_items_tenant_idx
  ON public.tenant_deletion_plan_items (tenant_id, plan_id);

CREATE TABLE IF NOT EXISTS public.tenant_deletion_plan_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  intent_id varchar(128) NOT NULL,
  request_digest char(64) NOT NULL,
  result_state varchar(16) NOT NULL CHECK (result_state IN ('partial', 'completed')),
  actor_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_deletion_plan_runs_plan_fk FOREIGN KEY (plan_id, tenant_id)
    REFERENCES public.tenant_deletion_plans (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tenant_deletion_plan_runs_tenant_intent_key UNIQUE (tenant_id, intent_id)
);

-- Platform ledger tombstone: no FK to tenants so it outlives the purged tenant.
CREATE TABLE IF NOT EXISTS public.tenant_deletion_tombstones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  jurisdiction char(2) NOT NULL,
  policy_ref varchar(256),
  policy_version varchar(64),
  disclosed_omissions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_deletion_tombstones_plan_key UNIQUE (plan_id)
);
CREATE INDEX IF NOT EXISTS tenant_deletion_tombstones_tenant_idx
  ON public.tenant_deletion_tombstones (tenant_id);

-- Immutability and no-delete guards (static, per table).
CREATE TRIGGER tenant_slug_claims_no_delete BEFORE DELETE ON public.tenant_slug_claims
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_no_delete_guard();
CREATE TRIGGER tenant_domain_claims_no_delete BEFORE DELETE ON public.tenant_domain_claims
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_no_delete_guard();
CREATE TRIGGER tenant_claim_events_append_only BEFORE UPDATE OR DELETE ON public.tenant_claim_events
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();
CREATE TRIGGER tenant_deletion_plans_no_delete BEFORE DELETE ON public.tenant_deletion_plans
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_no_delete_guard();
CREATE TRIGGER tenant_deletion_plan_items_no_delete BEFORE DELETE ON public.tenant_deletion_plan_items
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_no_delete_guard();
CREATE TRIGGER tenant_deletion_plan_items_immutable BEFORE UPDATE ON public.tenant_deletion_plan_items
  FOR EACH ROW EXECUTE FUNCTION public.tenant_deletion_plan_items_guard();
CREATE TRIGGER tenant_deletion_plan_runs_append_only BEFORE UPDATE OR DELETE ON public.tenant_deletion_plan_runs
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();
CREATE TRIGGER tenant_deletion_tombstones_append_only BEFORE UPDATE OR DELETE ON public.tenant_deletion_tombstones
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();

-- RLS on, direct client access denied (static, per table).
ALTER TABLE public.tenant_slug_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_slug_claims_deny_direct ON public.tenant_slug_claims
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.tenant_domain_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_domain_claims_deny_direct ON public.tenant_domain_claims
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.tenant_claim_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_claim_events_deny_direct ON public.tenant_claim_events
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.tenant_deletion_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_deletion_plans_deny_direct ON public.tenant_deletion_plans
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.tenant_deletion_plan_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_deletion_plan_items_deny_direct ON public.tenant_deletion_plan_items
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.tenant_deletion_plan_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_deletion_plan_runs_deny_direct ON public.tenant_deletion_plan_runs
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.tenant_deletion_tombstones ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_deletion_tombstones_deny_direct ON public.tenant_deletion_tombstones
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.tenant_slug_claims, public.tenant_domain_claims, public.tenant_claim_events,
  public.tenant_deletion_plans, public.tenant_deletion_plan_items, public.tenant_deletion_plan_runs,
  public.tenant_deletion_tombstones FROM anon, authenticated;
