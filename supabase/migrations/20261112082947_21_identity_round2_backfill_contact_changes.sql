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
