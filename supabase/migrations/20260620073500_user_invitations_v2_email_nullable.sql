-- Make user_invitations_v2.email nullable to support username-only invitations.
--
-- The admin invite form (apps/portal InviteUserForm) advertises Email as
-- "Optional — users can log in with username alone", and the invite flow
-- derives username/display_name independently of email. The backend DTO and
-- service now accept invites with no email; this migration aligns the column
-- so a NULL email can actually be persisted.
--
-- Postgres treats NULLs as distinct in a unique index, so the existing
-- @@unique([tenant_id, email]) constraint still permits multiple username-only
-- invitations per tenant while preventing duplicate real emails.

ALTER TABLE public.user_invitations_v2
  ALTER COLUMN email DROP NOT NULL;
