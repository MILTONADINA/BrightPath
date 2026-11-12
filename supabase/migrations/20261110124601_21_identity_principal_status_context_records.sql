-- Feature 21 (features/feature-21-identity-relationships.md), rollout step 1:
-- add the remaining required records EMPTY, with RLS on and deny-direct
-- policies (spec "Data Model Requirements"; "Rollout, Migration & Feature
-- Flags" step 1). Rows: FR-023 / US-21.1 (principals and provider bindings),
-- FR-016 / US-21.5 (account status events), FR-013 / US-21.7 (authority
-- transitions), FR-015 / US-21.6 / FR-009 (context selections).
--
-- No success path writes to identity_principals, identity_provider_bindings,
-- identity_account_status_events or identity_authority_transitions yet: the
-- owning operations stay server-denied while these decisions are OPEN:
--   DECISION::BP-PRINCIPAL-BIND-001          (bind ceremony approval)
--   DECISION::BP-ACCOUNT-STATUS-001          (allowed-edge table, appeal path)
--   DECISION::BP-ACCOUNT-AGE-TRANSITION-001  (age of adult authority, LB-08)
-- identity_context_selections is written only behind the server-side flag
-- identity.context-selection (default OFF).
--
-- Scope: every table carries tenant_id. Account-level records (principal,
-- binding, status event, context selection) are keyed by tenant + principal;
-- the authority transition is a learner record and carries the learner's
-- leaf organization_id with a composite same-scope FK to students. A context
-- selection carries organization_id for a school context; a tenant-wide
-- context is recorded explicitly by scope = 'tenant' (NULL organization_id is
-- never a wildcard: CHECK ties it to the scope column).
--
-- Static statements only (no DO / EXECUTE). Reachable only through the
-- NestJS service role. Reversible: DROP the five tables and the guard
-- function (no existing data is touched).
BEGIN;

-- Append-only guard shared by the two history tables below.
CREATE OR REPLACE FUNCTION public.bp_identity_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'identity.record_append_only'
    USING ERRCODE = 'check_violation';
END;
$$;

-- ---------------------------------------------------------------------------
-- 1. identity_principals (FR-023 / US-21.1). One BrightPath principal. No
--    contact column exists here: contact is never an identity key (FR-010).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.identity_principals (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  status      text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'active', 'restricted', 'compromised', 'suspended', 'closed')
  ),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT identity_principals_scope_key UNIQUE (tenant_id, id)
);

ALTER TABLE public.identity_principals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS identity_principals_deny_direct ON public.identity_principals;
CREATE POLICY identity_principals_deny_direct ON public.identity_principals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- 2. identity_provider_bindings (FR-023 / US-21.1). One verified provider
--    subject binds to exactly one principal: UNIQUE (provider, subject)
--    across ALL tenants, so a concurrent bind, subject reuse or cross-tenant
--    swap yields at most one row. bound_via is the opaque ceremony reference
--    (invitation or linking proof). No contact column is a key.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.identity_provider_bindings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  principal_id  uuid NOT NULL,
  provider      text NOT NULL CHECK (char_length(provider) BETWEEN 1 AND 64),
  subject       text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 255),
  bound_via     text NOT NULL CHECK (char_length(bound_via) BETWEEN 1 AND 128),
  bound_at      timestamptz NOT NULL,
  intent_id     uuid NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT identity_provider_bindings_principal_fk FOREIGN KEY (tenant_id, principal_id)
    REFERENCES public.identity_principals (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT identity_provider_bindings_provider_subject_key UNIQUE (provider, subject),
  CONSTRAINT identity_provider_bindings_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS identity_provider_bindings_principal_idx
  ON public.identity_provider_bindings (tenant_id, principal_id);

ALTER TABLE public.identity_provider_bindings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS identity_provider_bindings_deny_direct ON public.identity_provider_bindings;
CREATE POLICY identity_provider_bindings_deny_direct ON public.identity_provider_bindings
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- 3. identity_account_status_events (FR-016 / US-21.5). Append-only. Both
--    ends restricted to the six-state vocabulary and from <> to. The spec's
--    edge CHECK "against the allowed-edge table" waits on
--    DECISION::BP-ACCOUNT-STATUS-001; until then the backend allows no edge
--    (identity-account-status.rules.ts ALLOWED_STATUS_EDGES is empty).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.identity_account_status_events (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  principal_id    uuid NOT NULL,
  from_status     text NOT NULL CHECK (
    from_status IN ('pending', 'active', 'restricted', 'compromised', 'suspended', 'closed')
  ),
  to_status       text NOT NULL CHECK (
    to_status IN ('pending', 'active', 'restricted', 'compromised', 'suspended', 'closed')
  ),
  effective_at    timestamptz NOT NULL,
  actor_id        uuid NOT NULL,
  reason          text NOT NULL CHECK (reason ~ '^[a-z][a-z0-9_]{0,63}$'),
  intent_id       uuid NOT NULL,
  request_digest  text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT identity_account_status_events_edge_chk CHECK (from_status <> to_status),
  CONSTRAINT identity_account_status_events_principal_fk FOREIGN KEY (tenant_id, principal_id)
    REFERENCES public.identity_principals (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT identity_account_status_events_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS identity_account_status_events_principal_idx
  ON public.identity_account_status_events (tenant_id, principal_id, effective_at);

DROP TRIGGER IF EXISTS identity_account_status_events_append_only ON public.identity_account_status_events;
CREATE TRIGGER identity_account_status_events_append_only
  BEFORE UPDATE OR DELETE ON public.identity_account_status_events
  FOR EACH ROW EXECUTE FUNCTION public.bp_identity_append_only_guard();

DROP TRIGGER IF EXISTS identity_account_status_events_no_truncate ON public.identity_account_status_events;
CREATE TRIGGER identity_account_status_events_no_truncate
  BEFORE TRUNCATE ON public.identity_account_status_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_identity_append_only_guard();

ALTER TABLE public.identity_account_status_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS identity_account_status_events_deny_direct ON public.identity_account_status_events;
CREATE POLICY identity_account_status_events_deny_direct ON public.identity_account_status_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- 4. identity_authority_transitions (FR-013 / US-21.7). One PENDING
--    transition per learner (partial unique index). 'held' records a
--    disputed age holding the transition; the state set beyond 'pending' is
--    provisional until DECISION::BP-ACCOUNT-AGE-TRANSITION-001.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.identity_authority_transitions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id   uuid NOT NULL,
  learner_id        uuid NOT NULL,
  effective_at      timestamptz NOT NULL,
  jurisdiction_ref  text NOT NULL CHECK (char_length(jurisdiction_ref) BETWEEN 1 AND 128),
  state             text NOT NULL CHECK (state IN ('pending', 'held', 'applied', 'cancelled')),
  actor_id          uuid NOT NULL,
  intent_id         uuid NOT NULL,
  request_digest    text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  version           integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT identity_authority_transitions_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT identity_authority_transitions_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS identity_authority_transitions_one_pending_idx
  ON public.identity_authority_transitions (tenant_id, learner_id)
  WHERE state = 'pending';

CREATE INDEX IF NOT EXISTS identity_authority_transitions_learner_idx
  ON public.identity_authority_transitions (tenant_id, organization_id, learner_id, effective_at);

ALTER TABLE public.identity_authority_transitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS identity_authority_transitions_deny_direct ON public.identity_authority_transitions;
CREATE POLICY identity_authority_transitions_deny_direct ON public.identity_authority_transitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- 5. identity_context_selections (FR-015 / US-21.6 / FR-009). One row per
--    accepted selection, bound to the server-side session id taken from the
--    verified token (never body or header). Append-only: the latest row per
--    (tenant, principal, session) is the session's selection. ZERO_OR_ONE by
--    (tenant, principal, intent_id); the request digest detects a reused
--    intent with different content.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.identity_context_selections (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id  uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  scope            text NOT NULL CHECK (scope IN ('tenant', 'school')),
  principal_id     uuid NOT NULL,
  session_id       text NOT NULL CHECK (char_length(session_id) BETWEEN 1 AND 128),
  intent_id        uuid NOT NULL,
  request_digest   text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  selected_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT identity_context_selections_scope_chk CHECK (
    (scope = 'tenant' AND organization_id IS NULL)
    OR (scope = 'school' AND organization_id IS NOT NULL)
  ),
  CONSTRAINT identity_context_selections_intent_key UNIQUE (tenant_id, principal_id, intent_id)
);

CREATE INDEX IF NOT EXISTS identity_context_selections_session_idx
  ON public.identity_context_selections (tenant_id, principal_id, session_id, selected_at);

DROP TRIGGER IF EXISTS identity_context_selections_append_only ON public.identity_context_selections;
CREATE TRIGGER identity_context_selections_append_only
  BEFORE UPDATE OR DELETE ON public.identity_context_selections
  FOR EACH ROW EXECUTE FUNCTION public.bp_identity_append_only_guard();

ALTER TABLE public.identity_context_selections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS identity_context_selections_deny_direct ON public.identity_context_selections;
CREATE POLICY identity_context_selections_deny_direct ON public.identity_context_selections
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
