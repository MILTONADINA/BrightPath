-- Feature 96 — Identity and Enrolment Workflows, FR-009 (BP-INVITATION-REVOKE-001).
-- OWNER-INVITE-001: "re-send" is revoke plus re-issue; a delivered token is
-- never extended. Re-issue therefore revokes the pending row and creates a NEW
-- invitation row bound to the same e-mail, tenant, school and intended grant.
--
-- 1. The legacy full unique indexes on (tenant_id, email) and
--    (tenant_id, username) would make the new row collide with the revoked
--    one. They become partial unique indexes that ignore revoked rows only,
--    under the same names: every non-revoked row (pending, accepted, expired,
--    cancelled) keeps exactly the uniqueness it had before. Revoked rows are
--    terminal tombstones and are never revived (the issue path skips them).
-- 2. invitation_revocations gains reissued_invitation_id so a replayed
--    re-issue intent answers the same new invitation id. The column is set at
--    INSERT time only (the table is append-only).
--
-- RLS on both tables is unchanged (enabled; deny-direct). Backend predicates
-- tenant + school regardless.
BEGIN;

DROP INDEX IF EXISTS public.user_invitations_v2_tenant_id_email_key;
CREATE UNIQUE INDEX user_invitations_v2_tenant_id_email_key
  ON public.user_invitations_v2 (tenant_id, email)
  WHERE status <> 'revoked';

DROP INDEX IF EXISTS public.user_invitations_v2_tenant_id_username_key;
CREATE UNIQUE INDEX user_invitations_v2_tenant_id_username_key
  ON public.user_invitations_v2 (tenant_id, username)
  WHERE status <> 'revoked';

ALTER TABLE public.invitation_revocations
  ADD COLUMN IF NOT EXISTS reissued_invitation_id uuid NULL;

COMMENT ON COLUMN public.invitation_revocations.reissued_invitation_id IS
  'Feature 96 FR-009: the new invitation created by revoke-plus-re-issue; NULL for a plain revoke.';

CREATE UNIQUE INDEX IF NOT EXISTS invitation_revocations_reissued_key
  ON public.invitation_revocations (reissued_invitation_id)
  WHERE reissued_invitation_id IS NOT NULL;

COMMIT;
