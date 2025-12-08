-- ============================================================================
-- Security Hardening Part 7: The "Nuclear" Option for Persistent Warning
-- Dynamically finds and secures ANY function named 'create_student_with_profile'
-- regardless of its exact signature (overloads, type mismatches, etc.)
-- ============================================================================

DO $$
DECLARE
    r RECORD;
BEGIN
    -- Iterate over every function named 'create_student_with_profile' in public schema
    FOR r IN 
        SELECT p.oid::regprocedure::text as func_signature
        FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE p.proname = 'create_student_with_profile'
        AND n.nspname = 'public'
    LOOP
        RAISE NOTICE 'Applying security fix to: %', r.func_signature;
        
        -- Execute ALTER FUNCTION dynamically
        EXECUTE 'ALTER FUNCTION ' || r.func_signature || ' SET search_path = public, pg_temp';
    END LOOP;
END $$;
