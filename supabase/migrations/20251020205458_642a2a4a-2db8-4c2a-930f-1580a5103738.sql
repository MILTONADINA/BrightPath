-- Fix search_path for core functions only

DO $$
BEGIN
  -- Only alter functions that exist
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'archive_expired_invitations') THEN
    ALTER FUNCTION public.archive_expired_invitations() SET search_path = public;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'cleanup_old_audit_logs') THEN
    ALTER FUNCTION public.cleanup_old_audit_logs() SET search_path = public;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'trigger_initialize_communication_permissions') THEN
    ALTER FUNCTION public.trigger_initialize_communication_permissions() SET search_path = public;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_last_updated_at_column') THEN
    ALTER FUNCTION public.update_last_updated_at_column() SET search_path = public;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column') THEN
    ALTER FUNCTION public.update_updated_at_column() SET search_path = public;
  END IF;
  
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_user_invitations_v2_updated_at') THEN
    ALTER FUNCTION public.update_user_invitations_v2_updated_at() SET search_path = public;
  END IF;
END $$;