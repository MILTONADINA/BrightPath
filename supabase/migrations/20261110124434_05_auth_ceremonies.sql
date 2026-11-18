-- Feature 05 identity ceremonies (features/feature-05-auth-ceremonies.md).
--
-- Closed control-plane class (pre-principal, server-derived scope, no client
-- grant): auth_abuse_budgets, auth_ceremonies, auth_ceremony_events,
-- auth_ceremony_effects. They carry no tenant_id because no tenant is known
-- before a principal exists; only the NestJS backend (service_role) reads or
-- writes them. Tenant-scoped: identity_links, identity_repair_cases (tenant_id)
-- and applications_intake (tenant_id + ADR-006 leaf organization_id with a
-- composite same-scope foreign key).
--
-- No row here stores a password, token, TOTP seed, backup code or clear
-- mailbox: ceremony tokens and budget keys are keyed HMACs (FR-002, FR-012).
-- RLS is enabled on every table with a static deny-direct policy; the
-- backend's service_role bypasses RLS and predicates scope itself.

-- FR-002 / FR-012 / FR-013: durable cross-instance abuse budgets (counters only).
CREATE TABLE IF NOT EXISTS public.auth_abuse_budgets (
  budget_key   text        NOT NULL CHECK (length(budget_key) BETWEEN 16 AND 128),
  scope        text        NOT NULL CHECK (length(scope) BETWEEN 1 AND 64),
  window_start timestamptz NOT NULL,
  expires_at   timestamptz NOT NULL,
  count        integer     NOT NULL DEFAULT 1 CHECK (count >= 1),
  PRIMARY KEY (budget_key, window_start)
);
CREATE INDEX IF NOT EXISTS auth_abuse_budgets_expiry
  ON public.auth_abuse_budgets (expires_at);

-- FR-003 / FR-013 / FR-015: single-use, origin-bound ceremony artifacts.
CREATE TABLE IF NOT EXISTS public.auth_ceremonies (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose         text        NOT NULL CHECK (purpose IN ('recovery', 'setup')),
  subject_user_id uuid        NOT NULL,
  token_hash      text        NOT NULL UNIQUE CHECK (length(token_hash) BETWEEN 16 AND 128),
  origin          text        NOT NULL CHECK (length(origin) BETWEEN 1 AND 255),
  expires_at      timestamptz NOT NULL,
  attempt_count   integer     NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  claimed_at      timestamptz,
  claim_intent_id text        CHECK (claim_intent_id IS NULL OR length(claim_intent_id) BETWEEN 8 AND 128),
  outcome         text        NOT NULL DEFAULT 'pending'
    CHECK (outcome IN ('pending', 'completed', 'indeterminate', 'superseded')),
  created_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT auth_ceremonies_claim_coherent
    CHECK ((claimed_at IS NULL) = (claim_intent_id IS NULL)),
  CONSTRAINT auth_ceremonies_completed_claimed
    CHECK (outcome NOT IN ('completed', 'indeterminate') OR claimed_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS auth_ceremonies_subject_pending
  ON public.auth_ceremonies (subject_user_id, purpose) WHERE outcome = 'pending';

-- Redacted append-only audit facts for ceremonies (no token, mailbox, secret).
CREATE TABLE IF NOT EXISTS public.auth_ceremony_events (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  ceremony_id     uuid        REFERENCES public.auth_ceremonies (id) ON DELETE SET NULL,
  subject_user_id uuid,
  kind            text        NOT NULL CHECK (length(kind) BETWEEN 1 AND 80),
  created_at      timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS auth_ceremony_events_subject
  ON public.auth_ceremony_events (subject_user_id, created_at DESC);

-- FR-015: ZERO_OR_ONE effect ledger bound to operation, actor/scope, intent and digest.
CREATE TABLE IF NOT EXISTS public.auth_ceremony_effects (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  operation     text        NOT NULL CHECK (length(operation) BETWEEN 1 AND 64),
  actor_id      uuid        NOT NULL,
  scope         text        NOT NULL CHECK (length(scope) BETWEEN 1 AND 128),
  intent_id     text        NOT NULL CHECK (length(intent_id) BETWEEN 8 AND 128),
  effect_digest text        NOT NULL CHECK (effect_digest ~ '^[0-9a-f]{64}$'),
  cardinality   text        NOT NULL DEFAULT 'ZERO_OR_ONE' CHECK (cardinality = 'ZERO_OR_ONE'),
  result_ref    text,
  created_at    timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT auth_ceremony_effects_once UNIQUE (operation, actor_id, scope, intent_id)
);

-- FR-006 / FR-007 (disabled in release 1): explicit provider-identity links.
CREATE TABLE IF NOT EXISTS public.identity_links (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid        NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  principal_id     uuid        NOT NULL,
  provider         text        NOT NULL CHECK (length(provider) BETWEEN 1 AND 32),
  provider_subject text        NOT NULL CHECK (length(provider_subject) BETWEEN 1 AND 255),
  state            text        NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'unlinked')),
  intent_id        text        NOT NULL CHECK (length(intent_id) BETWEEN 8 AND 128),
  linked_at        timestamptz NOT NULL DEFAULT clock_timestamp(),
  unlinked_at      timestamptz,
  CONSTRAINT identity_links_unlinked_at CHECK ((state = 'unlinked') = (unlinked_at IS NOT NULL)),
  CONSTRAINT identity_links_intent UNIQUE (tenant_id, intent_id)
);
-- One active holder per provider subject: a second principal is a conflict, never a merge.
CREATE UNIQUE INDEX IF NOT EXISTS identity_links_active_subject
  ON public.identity_links (provider, provider_subject) WHERE state = 'active';
CREATE INDEX IF NOT EXISTS identity_links_principal
  ON public.identity_links (tenant_id, principal_id) WHERE state = 'active';

-- FR-008 (disabled in release 1): evidence-reviewed split with per-record provenance.
CREATE TABLE IF NOT EXISTS public.identity_repair_cases (
  id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid        NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  source_principal_id   uuid        NOT NULL,
  reviewer_principal_id uuid        NOT NULL,
  evidence_refs         jsonb       NOT NULL CHECK (jsonb_typeof(evidence_refs) = 'array'
                                                    AND jsonb_array_length(evidence_refs) > 0),
  moves                 jsonb       NOT NULL CHECK (jsonb_typeof(moves) = 'array'
                                                    AND jsonb_array_length(moves) > 0),
  state                 text        NOT NULL DEFAULT 'recorded' CHECK (state IN ('recorded')),
  intent_id             text        NOT NULL CHECK (length(intent_id) BETWEEN 8 AND 128),
  created_at            timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT identity_repair_no_self_review CHECK (reviewer_principal_id <> source_principal_id),
  CONSTRAINT identity_repair_cases_intent UNIQUE (tenant_id, intent_id)
);

-- FR-005 (disabled in release 1): minimum-data application intake.
CREATE TABLE IF NOT EXISTS public.applications_intake (
  id                      uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid         NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id         uuid         NOT NULL,
  intent_id               text         NOT NULL CHECK (length(intent_id) BETWEEN 8 AND 128),
  intended_period         varchar(32)  NOT NULL,
  applicant_given_name    varchar(100) NOT NULL,
  applicant_family_name   varchar(100) NOT NULL,
  applicant_date_of_birth date         NOT NULL,
  contact_email           varchar(254) NOT NULL,
  contact_digest          text         NOT NULL CHECK (contact_digest ~ '^[0-9a-f]{64}$'),
  locale                  varchar(10),
  duplicate_candidate     boolean      NOT NULL DEFAULT false,
  state                   text         NOT NULL DEFAULT 'submitted' CHECK (state IN ('submitted')),
  submitted_by            uuid         NOT NULL,
  created_at              timestamptz  NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT applications_intake_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT applications_intake_school_scope FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS applications_intake_contact
  ON public.applications_intake (tenant_id, organization_id, contact_digest);

-- RLS on, static deny-direct policies, no client grants.
ALTER TABLE public.auth_abuse_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_ceremonies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_ceremony_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_ceremony_effects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.identity_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.identity_repair_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications_intake ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.auth_abuse_budgets FROM anon, authenticated;
REVOKE ALL ON public.auth_ceremonies FROM anon, authenticated;
REVOKE ALL ON public.auth_ceremony_events FROM anon, authenticated;
REVOKE ALL ON public.auth_ceremony_effects FROM anon, authenticated;
REVOKE ALL ON public.identity_links FROM anon, authenticated;
REVOKE ALL ON public.identity_repair_cases FROM anon, authenticated;
REVOKE ALL ON public.applications_intake FROM anon, authenticated;

CREATE POLICY auth_abuse_budgets_deny_direct ON public.auth_abuse_budgets
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY auth_ceremonies_deny_direct ON public.auth_ceremonies
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY auth_ceremony_events_deny_direct ON public.auth_ceremony_events
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY auth_ceremony_effects_deny_direct ON public.auth_ceremony_effects
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY identity_links_deny_direct ON public.identity_links
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY identity_repair_cases_deny_direct ON public.identity_repair_cases
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY applications_intake_deny_direct ON public.applications_intake
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
