-- Add temp_password column to store plaintext password for pending invitations
-- This will be cleared when invitation is accepted for security
ALTER TABLE public.user_invitations_v2
ADD COLUMN temp_password TEXT;

COMMENT ON COLUMN public.user_invitations_v2.temp_password IS 'Temporary plaintext password - only stored for pending invitations, cleared on acceptance';

-- Create function to clear temp password when invitation is accepted
CREATE OR REPLACE FUNCTION public.clear_temp_password_on_accept()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- When status changes to 'accepted', clear the temp password
  IF NEW.status = 'accepted' AND OLD.status = 'pending' THEN
    NEW.temp_password = NULL;
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger to automatically clear temp password on acceptance
CREATE TRIGGER clear_temp_password_trigger
  BEFORE UPDATE ON public.user_invitations_v2
  FOR EACH ROW
  WHEN (NEW.status = 'accepted' AND OLD.status = 'pending')
  EXECUTE FUNCTION public.clear_temp_password_on_accept();