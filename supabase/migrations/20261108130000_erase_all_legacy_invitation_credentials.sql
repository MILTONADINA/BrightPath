-- OWNER-INVITE-001 gate round (PR #435).
--
-- 20261108120000 expired legacy pending rows and replaced their raw token with
-- an unkeyed SHA-256 digest. Two gaps remain. The decision requires a keyed
-- hash, and the code now uses HMAC-SHA256 under the server-held ENCRYPTION_KEY,
-- which SQL cannot compute. And 20261108120000 touched pending rows only, so
-- accepted, cancelled and expired rows kept their raw token at rest.
--
-- This migration erases every remaining legacy credential in
-- public.user_invitations_v2, whatever its status. It does NOT touch the older
-- public.user_invitations.token column: the SMS and WhatsApp invite Edge Functions
-- still read it, and erasing it would void links they already sent. That table is
-- an open residual (owner decision: move those flows to keyed digests, then erase).
-- Each value becomes a random marker that no keyed digest of a presented token
-- can equal, so neither the plaintext nor an unkeyed derivative of it survives.
-- Statuses are not changed here. Pre-launch, no keyed-hash invitation exists
-- when this runs (the same assumption as 20261108120000).
BEGIN;

UPDATE public.user_invitations_v2
SET invitation_token = 'erased-invitation-token:' || gen_random_uuid()::text,
    updated_at = now()
WHERE invitation_token NOT LIKE 'erased-invitation-token:%';

COMMIT;
