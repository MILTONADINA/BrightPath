-- OWNER-INVITE-001: invitation tokens are stored only as SHA-256 digests.
-- Before that change, pending rows in user_invitations_v2 held the raw token.
-- Acceptance now matches only digests, so those legacy rows can never be
-- accepted, and their plaintext credential stays at rest.
--
-- A raw token and a SHA-256 hex digest are both 64 hex characters, so the
-- stored value cannot be classified by shape. Pre-launch, no invitation issued
-- after the digest change exists when this migration runs, so every pending
-- row is treated as legacy: it is expired, and its stored value is replaced by
-- its digest (the same value hashInvitationToken produces), which erases the
-- plaintext. Admins re-send by inviting the same address again; the create path
-- re-issues expired rows. Resend itself only acts on pending rows.
BEGIN;

UPDATE public.user_invitations_v2
SET status = 'expired',
    invitation_token = encode(sha256(convert_to(invitation_token, 'UTF8')), 'hex'),
    updated_at = now()
WHERE status = 'pending';

COMMIT;
