-- Verify RPC Functions Exist
-- Run this in Supabase SQL Editor to check which functions exist

SELECT
    routine_name,
    routine_type,
    data_type as return_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_type = 'FUNCTION'
  AND routine_name IN (
    'acquire_import_lock',
    'compute_mean_scores',
    'initialize_communication_permissions',
    'initialize_tenant_for_signup',
    'create_student_with_profile',
    'create_staff_with_profile',
    'create_staff_member_atomic',
    'increment_usage_counter',
    'release_import_lock',
    'create_api_key'
  )
ORDER BY routine_name;

