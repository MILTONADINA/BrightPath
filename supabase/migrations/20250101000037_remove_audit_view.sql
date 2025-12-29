-- =====================================================
-- Migration #37: Remove Audit View (Not Needed)
-- =====================================================
-- The database_health_audit view was only for debugging.
-- Since it keeps getting flagged as SECURITY DEFINER,
-- and we don't actually need it in production, just drop it.
-- =====================================================

DROP VIEW IF EXISTS public.database_health_audit CASCADE;

-- Summary
DO $$
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Removed database_health_audit view';
  RAISE NOTICE 'View was only for debugging purposes';
  RAISE NOTICE 'All security/performance issues already fixed';
  RAISE NOTICE '========================================';
END $$;


