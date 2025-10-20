-- Drop old invitation system
DROP FUNCTION IF EXISTS public.create_user_invitation(uuid, uuid, text, text, text, app_role, text, uuid);
DROP TABLE IF EXISTS public.user_invitations;

-- Add cleanup function for expired invitations
CREATE OR REPLACE FUNCTION public.archive_expired_invitations()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE user_invitations_v2
  SET status = 'expired'
  WHERE status = 'pending'
    AND expires_at < NOW();
END;
$$;