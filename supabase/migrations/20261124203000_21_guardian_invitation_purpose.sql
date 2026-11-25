-- P3 build step 4 (docs/product/release-profiles/P3_GUARDIAN_STUDENT_PAYER_MATRIX.md,
-- matrix row G-10): the staff invitation ceremony gains a guardian purpose.
--
-- A guardian invitation is the same identity_invitations row (hashed,
-- single-use token; FR-020 unchanged for staff) with two facts:
--   1. purpose = 'guardian'            (every existing row stays 'staff')
--   2. relationship_id = ONE existing live learner_relationships row
-- The composite same-scope FK means the named relationship must belong to the
-- same tenant AND leaf school as the invitation, so a foreign or sibling-school
-- relationship cannot be stored (R14, ADR-006). A staff invitation must name no
-- relationship and a guardian invitation must name exactly one; the CHECK
-- enforces that both ways at the storage boundary.
--
-- One pending guardian invitation per relationship: two invitations cannot
-- race to bind the same guardian party (acceptance additionally re-checks and
-- binds that party with `user_id IS NULL`).
--
-- identity_invitations already has RLS enabled with the deny-direct policy for
-- anon/authenticated (20261110124421_21_identity_relationships_invitations.sql);
-- the new columns are covered by that table policy, and the table is reachable
-- only through the NestJS service role.
BEGIN;

ALTER TABLE public.identity_invitations
  ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'staff',
  ADD COLUMN IF NOT EXISTS relationship_id uuid;

ALTER TABLE public.identity_invitations
  ADD CONSTRAINT identity_invitations_purpose_chk
    CHECK (purpose IN ('staff', 'guardian')),
  ADD CONSTRAINT identity_invitations_purpose_relationship_chk
    CHECK ((purpose = 'guardian') = (relationship_id IS NOT NULL)),
  ADD CONSTRAINT identity_invitations_relationship_fk
    FOREIGN KEY (tenant_id, organization_id, relationship_id)
    REFERENCES public.learner_relationships (tenant_id, organization_id, id)
    ON DELETE RESTRICT;

CREATE UNIQUE INDEX IF NOT EXISTS identity_invitations_one_pending_guardian_idx
  ON public.identity_invitations (tenant_id, relationship_id)
  WHERE state = 'pending' AND purpose = 'guardian';

COMMIT;
