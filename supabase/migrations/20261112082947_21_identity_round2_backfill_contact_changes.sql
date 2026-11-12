-- Feature 21 round migration (one file): part A backfills learner_relationships
-- from student_guardians (FR-011/FR-012/FR-018/US-21.8); part B adds the
-- contact change ceremony tables (US-21.4/FR-014/FR-027). Each part is its
-- own transaction; both are additive.

-- ===== Part A =====
-- Feature 21 (features/feature-21-identity-relationships.md), rollout step 3:
-- backfill learner_relationships from student_guardians (FR-011, FR-012,
-- FR-018, US-21.8; spec "Data Model" migration split and "Rollout, Migration &
-- Feature Flags").
--
-- Forward-only and additive. student_guardians is NOT modified: it stays the
-- authoritative read path while the server-side flag identity.relationships is
-- off (the default), so rollback is "leave the flag off".
--
-- Rules applied here:
--   * Exactly ONE guardian-purpose row per student_guardians link, marked
--     legacy = true, state 'active', version 1, effective from the link's
--     created_at, carrying tenant_id and the learner's leaf organization_id.
--   * Each inserted relationship gets its version-1 provenance row and its
--     outbox row in this same transaction.
--   * NO pickup, emergency_contact or primary-contact rows are created. The
--     legacy flags is_emergency_contact (default true), can_pickup (default
--     true) and is_primary_contact (default false) carry no actor provenance,
--     so a value equal to its old default cannot be told apart from a
--     deliberate choice; it is dropped, not trusted. Purpose-specific rows are
--     established later through the versioned relationship workflow.
--   * Quarantine: a link is NOT inserted when its learner or guardian is in a
--     different tenant, the learner has no organization, or the learner's
--     organization does not belong to the link's tenant. Such links remain only
--     in student_guardians and surface as legacy-only differences in the step 4
--     dual-read comparison (learner-relationship-dual-read.helper.ts).
--   * Idempotent: deterministic ids derived from the student_guardians id plus
--     ON CONFLICT DO NOTHING, so a re-run inserts nothing new. A link whose
--     (learner, guardian, guardian purpose) already has an open, non-legacy
--     relationship is skipped by the one-open unique index.
--   * Static statements only; RLS and deny-direct policies already exist on
--     all three tables (20261110184421_21_identity_relationships_invitations).
--
-- The migration actor is the nil uuid: no human actor exists for a backfill,
-- and created_by / actor_id are provenance columns, not grants.
BEGIN;

-- 1. Relationship rows (guardian purpose only).
INSERT INTO public.learner_relationships (
  id,
  tenant_id,
  organization_id,
  learner_id,
  party_type,
  party_id,
  purpose,
  state,
  effective_from,
  effective_to,
  proof_ref,
  consent_basis_ref,
  custody_restriction_ref,
  version,
  legacy,
  created_by,
  created_at,
  updated_at
)
SELECT
  md5('bp21-lr-backfill:relationship:' || sg.id::text)::uuid,
  sg.tenant_id,
  s.organization_id,
  sg.student_id,
  'guardian',
  sg.guardian_id,
  'guardian',
  'active',
  sg.created_at,
  NULL,
  'legacy:student_guardians',
  NULL,
  NULL,
  1,
  true,
  '00000000-0000-0000-0000-000000000000'::uuid,
  now(),
  now()
FROM public.student_guardians AS sg
JOIN public.students AS s
  ON s.id = sg.student_id
 AND s.tenant_id = sg.tenant_id
JOIN public.guardians AS g
  ON g.id = sg.guardian_id
 AND g.tenant_id = sg.tenant_id
JOIN public.organizations AS o
  ON o.id = s.organization_id
 AND o.tenant_id = sg.tenant_id
WHERE s.organization_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- 2. Version-1 provenance row for every backfilled relationship that exists
--    under its deterministic id (skipped links have no row here).
INSERT INTO public.learner_relationship_versions (
  id,
  tenant_id,
  organization_id,
  relationship_id,
  version,
  transition,
  state,
  effective_from,
  effective_to,
  evidence_ref,
  actor_id,
  intent_id,
  request_digest,
  created_at
)
SELECT
  md5('bp21-lr-backfill:version:' || sg.id::text)::uuid,
  lr.tenant_id,
  lr.organization_id,
  lr.id,
  1,
  'establish',
  'active',
  lr.effective_from,
  NULL,
  'legacy:student_guardians',
  '00000000-0000-0000-0000-000000000000'::uuid,
  md5('bp21-lr-backfill:intent:' || sg.id::text)::uuid,
  encode(sha256(convert_to('bp21-lr-backfill:digest:' || sg.id::text, 'UTF8')), 'hex'),
  now()
FROM public.student_guardians AS sg
JOIN public.learner_relationships AS lr
  ON lr.id = md5('bp21-lr-backfill:relationship:' || sg.id::text)::uuid
 AND lr.tenant_id = sg.tenant_id
 AND lr.learner_id = sg.student_id
 AND lr.party_type = 'guardian'
 AND lr.party_id = sg.guardian_id
 AND lr.purpose = 'guardian'
 AND lr.legacy = true
 AND lr.version = 1
ON CONFLICT DO NOTHING;

-- 3. Outbox row for every backfilled relationship, same transaction.
INSERT INTO public.learner_relationship_outbox (
  id,
  tenant_id,
  organization_id,
  relationship_id,
  version,
  event_type,
  created_at,
  published_at
)
SELECT
  md5('bp21-lr-backfill:outbox:' || sg.id::text)::uuid,
  lr.tenant_id,
  lr.organization_id,
  lr.id,
  1,
  'relationship.created',
  now(),
  NULL
FROM public.student_guardians AS sg
JOIN public.learner_relationships AS lr
  ON lr.id = md5('bp21-lr-backfill:relationship:' || sg.id::text)::uuid
 AND lr.tenant_id = sg.tenant_id
 AND lr.learner_id = sg.student_id
 AND lr.party_type = 'guardian'
 AND lr.party_id = sg.guardian_id
 AND lr.purpose = 'guardian'
 AND lr.legacy = true
 AND lr.version = 1
ON CONFLICT DO NOTHING;

COMMIT;

-- ===== Part B =====
--
-- Feature 21 (features/feature-21-identity-relationships.md) US-21.4, FR-014,
-- FR-027: change one login or notice contact only after proof of old and new
-- authority.
--
-- 1. identity_contact_changes: one row per change ceremony. The new contact
--    is stored ONLY as a keyed digest (never plaintext, never an identity
--    key); each single-use code only as a keyed digest, erased on use. One
--    OPEN change per principal (partial unique index); ZERO_OR_ONE by
--    (tenant, principal, intent_id). A completed row must carry both proof
--    references. Operator-assisted evidence (LB-06-F08) is stored only as an
--    opaque call-back reference plus actor ids.
-- 2. identity_contact_change_code_issues: append-only issue log for the
--    AUTH-CEREMONY-LIFETIMES verification budget (BFF_VERIFICATION_LIMIT per
--    BFF_VERIFICATION_WINDOW_SECONDS, enforced by the backend from config).
--
-- Account-level records: scoped by tenant_id and principal_id; there is no
-- leaf-school column because a principal's sign-in/notice contact is not one
-- school's record (recorded as an open question in the stage notes).
-- Reachable only through the NestJS service role: RLS on, anon/authenticated
-- denied directly. Reversible: DROP both tables (no existing data touched).
BEGIN;

CREATE TABLE IF NOT EXISTS public.identity_contact_changes (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  principal_id           uuid NOT NULL,
  channel                text NOT NULL CHECK (channel IN ('email', 'phone')),
  new_contact_digest     text NOT NULL CHECK (new_contact_digest ~ '^[0-9a-f]{64}$'),
  request_digest         text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  intent_id              uuid NOT NULL,
  old_proof_method       text NOT NULL CHECK (old_proof_method IN ('code', 'operator_assisted')),
  old_code_hash          text CHECK (old_code_hash IS NULL OR old_code_hash ~ '^[0-9a-f]{64}$'),
  old_code_attempts      integer NOT NULL DEFAULT 0 CHECK (old_code_attempts >= 0),
  new_code_hash          text CHECK (new_code_hash IS NULL OR new_code_hash ~ '^[0-9a-f]{64}$'),
  new_code_attempts      integer NOT NULL DEFAULT 0 CHECK (new_code_attempts >= 0),
  proof_old_ref          text CHECK (proof_old_ref IS NULL OR char_length(proof_old_ref) BETWEEN 1 AND 128),
  proof_new_ref          text CHECK (proof_new_ref IS NULL OR char_length(proof_new_ref) BETWEEN 1 AND 128),
  old_proven_at          timestamptz,
  new_proven_at          timestamptz,
  operator_id            uuid,
  operator_callback_ref  text CHECK (operator_callback_ref IS NULL OR char_length(operator_callback_ref) BETWEEN 1 AND 128),
  operator_recorded_at   timestamptz,
  second_admin_id        uuid,
  second_admin_absent    boolean,
  state                  text NOT NULL CHECK (
    state IN ('open', 'old_proven', 'new_proven', 'completed', 'disputed', 'cancelled', 'expired')
  ),
  cancel_reason          text CHECK (cancel_reason IS NULL OR cancel_reason IN ('principal_cancelled', 'attempts_spent')),
  expires_at             timestamptz NOT NULL,
  completed_at           timestamptz,
  cancelled_at           timestamptz,
  version                integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT identity_contact_changes_intent_key UNIQUE (tenant_id, principal_id, intent_id),
  -- Completion requires both proofs and the completion instant.
  CONSTRAINT identity_contact_changes_completed_chk CHECK (
    state <> 'completed'
    OR (completed_at IS NOT NULL AND proof_old_ref IS NOT NULL AND proof_new_ref IS NOT NULL)
  ),
  -- Past the old leg, the old proof is recorded.
  CONSTRAINT identity_contact_changes_old_proof_chk CHECK (
    state NOT IN ('old_proven', 'new_proven', 'completed', 'disputed')
    OR proof_old_ref IS NOT NULL
  ),
  -- Operator evidence (LB-06-F08): never self-assisted; the confirmer is a
  -- different administrator, or the absence of one is recorded.
  CONSTRAINT identity_contact_changes_operator_chk CHECK (
    (operator_id IS NULL OR operator_id <> principal_id)
    AND (second_admin_id IS NULL OR (second_admin_id <> principal_id AND second_admin_id <> operator_id))
    AND (operator_id IS NULL) = (operator_callback_ref IS NULL)
    AND (old_proof_method = 'operator_assisted' OR operator_id IS NULL)
  )
);

-- One OPEN change per principal; settled history stays.
CREATE UNIQUE INDEX IF NOT EXISTS identity_contact_changes_one_open_idx
  ON public.identity_contact_changes (tenant_id, principal_id)
  WHERE state IN ('open', 'old_proven', 'new_proven');

CREATE INDEX IF NOT EXISTS identity_contact_changes_principal_idx
  ON public.identity_contact_changes (tenant_id, principal_id, state);

ALTER TABLE public.identity_contact_changes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS identity_contact_changes_deny_direct ON public.identity_contact_changes;
CREATE POLICY identity_contact_changes_deny_direct ON public.identity_contact_changes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.identity_contact_change_code_issues (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  principal_id  uuid NOT NULL,
  change_id     uuid NOT NULL REFERENCES public.identity_contact_changes(id) ON DELETE CASCADE,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS identity_contact_change_code_issues_budget_idx
  ON public.identity_contact_change_code_issues (tenant_id, principal_id, created_at);

ALTER TABLE public.identity_contact_change_code_issues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS identity_contact_change_code_issues_deny_direct ON public.identity_contact_change_code_issues;
CREATE POLICY identity_contact_change_code_issues_deny_direct ON public.identity_contact_change_code_issues
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
