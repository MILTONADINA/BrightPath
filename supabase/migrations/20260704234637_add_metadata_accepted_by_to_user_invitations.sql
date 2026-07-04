-- Add metadata + accepted_by to user_invitations.
--
-- The user-invitation edge functions (create-invitation, accept-invitation,
-- onboarding-group, create-bulk-invitations) write a `metadata` jsonb bag
-- (first_name/last_name/school_id/display_name/temp_password/channel/…) at
-- invite time and read it back at accept time (accept-invitation reads
-- metadata.first_name / metadata.last_name to name the new profile), and
-- accept-invitation stamps `accepted_by` with the accepting user's id. Neither
-- column existed on user_invitations, so — on top of those functions targeting
-- a non-existent `invitations` table (fixed in the same change) — every invite
-- create/accept would have raised "column does not exist" once repointed.
--
-- metadata: nullable jsonb (defaults to an empty object for new rows so a NULL
-- read is never dereferenced). accepted_by: nullable uuid audit column (who
-- accepted); no FK so it can hold an auth.users id without coupling to a
-- specific profile table.

ALTER TABLE public.user_invitations
  ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS accepted_by uuid;

COMMENT ON COLUMN public.user_invitations.metadata IS
  'Invite-time bag consumed at accept time (first_name/last_name/school_id/etc.).';
COMMENT ON COLUMN public.user_invitations.accepted_by IS
  'User id that accepted the invitation (audit; set by accept-invitation).';
