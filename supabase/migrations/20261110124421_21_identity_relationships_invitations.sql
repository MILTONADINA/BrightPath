-- Feature 21 (features/feature-21-identity-relationships.md): purpose-specific,
-- effective-dated, versioned learner relationships (US-21.8, US-21.9, US-21.10,
-- FR-011, FR-017, FR-018, FR-021, FR-022, FR-024).
--
-- Expand step only: three new, empty tables. student_guardians is untouched;
-- the legacy backfill (guardian rows for every link, pickup/emergency rows only
-- where an actor explicitly set the flag) is a later, separately reviewed step
-- (spec "Rollout, Migration & Feature Flags", step 3) because the legacy flags
-- carry no actor provenance today.
--
-- 1. learner_relationships: one (learner, party, purpose) record per open
--    relationship, scoped by tenant AND the learner's leaf school through a
--    composite same-scope FK to students. No default-true pickup or emergency
--    flag exists: each purpose is its own row.
-- 2. learner_relationship_versions: append-only provenance, one row per
--    transition, unique per (tenant, intent) for zero-or-one effects.
-- 3. learner_relationship_outbox: revocation/change events committed in the
--    same transaction as the relationship change.
--
-- All tables here are reachable only through the NestJS service role: RLS is on and
-- anon/authenticated are denied directly.
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_learner_relationship_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'learner_relationship.version_append_only'
    USING ERRCODE = 'check_violation';
END;
$$;

CREATE TABLE IF NOT EXISTS public.learner_relationships (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id          uuid NOT NULL,
  learner_id               uuid NOT NULL,
  party_type               text NOT NULL CHECK (party_type IN ('guardian', 'principal')),
  party_id                 uuid NOT NULL,
  purpose                  text NOT NULL CHECK (
    purpose IN ('guardian', 'payer', 'sponsor', 'pickup', 'emergency_contact', 'communication')
  ),
  state                    text NOT NULL CHECK (
    state IN ('active', 'narrowed', 'disputed', 'superseded', 'revoked')
  ),
  effective_from           timestamptz NOT NULL,
  effective_to             timestamptz,
  proof_ref                text NOT NULL CHECK (char_length(proof_ref) BETWEEN 1 AND 128),
  consent_basis_ref        text CHECK (consent_basis_ref IS NULL OR char_length(consent_basis_ref) BETWEEN 1 AND 128),
  custody_restriction_ref  text CHECK (custody_restriction_ref IS NULL OR char_length(custody_restriction_ref) BETWEEN 1 AND 128),
  version                  integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  legacy                   boolean NOT NULL DEFAULT false,
  created_by               uuid NOT NULL,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learner_relationships_interval_chk CHECK (
    effective_to IS NULL OR effective_to > effective_from
  ),
  CONSTRAINT learner_relationships_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT learner_relationships_scope_key UNIQUE (tenant_id, organization_id, id)
);

-- One OPEN record per (learner, party, purpose); closed history stays.
CREATE UNIQUE INDEX IF NOT EXISTS learner_relationships_one_open_idx
  ON public.learner_relationships (tenant_id, learner_id, party_type, party_id, purpose)
  WHERE state IN ('active', 'narrowed', 'disputed');

-- Index-backed live union per (tenant, learner, purpose, interval) (NFR scale).
CREATE INDEX IF NOT EXISTS learner_relationships_live_idx
  ON public.learner_relationships (tenant_id, learner_id, purpose, effective_from, effective_to);

CREATE INDEX IF NOT EXISTS learner_relationships_party_idx
  ON public.learner_relationships (tenant_id, party_type, party_id, purpose);

CREATE INDEX IF NOT EXISTS learner_relationships_page_idx
  ON public.learner_relationships (tenant_id, organization_id, learner_id, created_at, id);

ALTER TABLE public.learner_relationships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS learner_relationships_deny_direct ON public.learner_relationships;
CREATE POLICY learner_relationships_deny_direct ON public.learner_relationships
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.learner_relationship_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  relationship_id  uuid NOT NULL,
  version          integer NOT NULL CHECK (version >= 1),
  transition       text NOT NULL CHECK (
    transition IN ('establish', 'narrow', 'dispute', 'supersede', 'revoke')
  ),
  state            text NOT NULL CHECK (
    state IN ('active', 'narrowed', 'disputed', 'superseded', 'revoked')
  ),
  effective_from   timestamptz NOT NULL,
  effective_to     timestamptz,
  evidence_ref     text CHECK (evidence_ref IS NULL OR char_length(evidence_ref) BETWEEN 1 AND 128),
  actor_id         uuid NOT NULL,
  intent_id        uuid NOT NULL,
  request_digest   text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learner_relationship_versions_relationship_fk
    FOREIGN KEY (tenant_id, organization_id, relationship_id)
    REFERENCES public.learner_relationships (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT learner_relationship_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT learner_relationship_versions_version_key UNIQUE (relationship_id, version)
);

ALTER TABLE public.learner_relationship_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS learner_relationship_versions_deny_direct ON public.learner_relationship_versions;
CREATE POLICY learner_relationship_versions_deny_direct ON public.learner_relationship_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Versions are provenance: never rewritten or removed.
DROP TRIGGER IF EXISTS learner_relationship_versions_append_only ON public.learner_relationship_versions;
CREATE TRIGGER learner_relationship_versions_append_only
  BEFORE UPDATE OR DELETE ON public.learner_relationship_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_learner_relationship_append_only_guard();

DROP TRIGGER IF EXISTS learner_relationship_versions_no_truncate ON public.learner_relationship_versions;
CREATE TRIGGER learner_relationship_versions_no_truncate
  BEFORE TRUNCATE ON public.learner_relationship_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_learner_relationship_append_only_guard();

CREATE TABLE IF NOT EXISTS public.learner_relationship_outbox (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  relationship_id  uuid NOT NULL,
  version          integer NOT NULL CHECK (version >= 1),
  event_type       text NOT NULL CHECK (
    event_type IN (
      'relationship.created',
      'relationship.narrowed',
      'relationship.disputed',
      'relationship.superseded',
      'relationship.revoked'
    )
  ),
  created_at       timestamptz NOT NULL DEFAULT now(),
  published_at     timestamptz,
  CONSTRAINT learner_relationship_outbox_relationship_fk
    FOREIGN KEY (tenant_id, organization_id, relationship_id)
    REFERENCES public.learner_relationships (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT learner_relationship_outbox_version_key UNIQUE (relationship_id, version)
);

CREATE INDEX IF NOT EXISTS learner_relationship_outbox_unpublished_idx
  ON public.learner_relationship_outbox (tenant_id, created_at)
  WHERE published_at IS NULL;

ALTER TABLE public.learner_relationship_outbox ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS learner_relationship_outbox_deny_direct ON public.learner_relationship_outbox;
CREATE POLICY learner_relationship_outbox_deny_direct ON public.learner_relationship_outbox
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- 4. identity_invitations (US-21.2, US-21.3, FR-019, FR-020; DC-3): the token
--    and the intended contact are stored only as keyed digests; one pending
--    invitation per (tenant, leaf, contact digest); single consumption by
--    compare-and-set on (state, version). user_invitations_v2 is untouched
--    here; its cutover and contraction are a later step (DC-3).
CREATE TABLE IF NOT EXISTS public.identity_invitations (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  token_hash               text NOT NULL CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  intended_contact_digest  text NOT NULL CHECK (intended_contact_digest ~ '^[0-9a-f]{64}$'),
  capability_ceiling_ref   text NOT NULL CHECK (char_length(capability_ceiling_ref) BETWEEN 1 AND 128),
  state                    text NOT NULL CHECK (
    state IN ('pending', 'consumed', 'revoked', 'withdrawn')
  ),
  expires_at               timestamptz NOT NULL,
  issued_by                uuid NOT NULL,
  issue_intent_id          uuid NOT NULL,
  request_digest           text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  consumed_at              timestamptz,
  consumed_by_subject      uuid,
  accept_intent_id         uuid,
  revoked_at               timestamptz,
  revoked_by               uuid,
  revoke_intent_id         uuid,
  version                  integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT identity_invitations_token_hash_key UNIQUE (token_hash),
  CONSTRAINT identity_invitations_issue_intent_key UNIQUE (tenant_id, issued_by, issue_intent_id),
  CONSTRAINT identity_invitations_consumed_chk CHECK (
    (state = 'consumed') = (consumed_at IS NOT NULL AND consumed_by_subject IS NOT NULL)
  ),
  CONSTRAINT identity_invitations_revoked_chk CHECK (
    (state = 'revoked') = (revoked_at IS NOT NULL AND revoked_by IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS identity_invitations_one_pending_idx
  ON public.identity_invitations (tenant_id, organization_id, intended_contact_digest)
  WHERE state = 'pending';

CREATE INDEX IF NOT EXISTS identity_invitations_issuer_idx
  ON public.identity_invitations (tenant_id, issued_by, created_at);

CREATE INDEX IF NOT EXISTS identity_invitations_leaf_pending_idx
  ON public.identity_invitations (tenant_id, organization_id, state, expires_at);

ALTER TABLE public.identity_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS identity_invitations_deny_direct ON public.identity_invitations;
CREATE POLICY identity_invitations_deny_direct ON public.identity_invitations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
