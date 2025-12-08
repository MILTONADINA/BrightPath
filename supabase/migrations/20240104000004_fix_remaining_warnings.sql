-- ============================================================================
-- Security Hardening Part 6: Fix Remaining 3 Warnings
-- Manually targets functions that were missed or had signature mismatches
-- ============================================================================

DO $$
BEGIN
    -- 1. compute_mean_scores
    -- Signature from DB: (p_term_id uuid)
    BEGIN
        ALTER FUNCTION public.compute_mean_scores(uuid) SET search_path = public, pg_temp;
    EXCEPTION WHEN undefined_function THEN NULL;
    END;

    -- 2. get_tenant_entitlements_v2
    -- Signature from DB: (p_tenant_id uuid)
    BEGIN
        ALTER FUNCTION public.get_tenant_entitlements_v2(uuid) SET search_path = public, pg_temp;
    EXCEPTION WHEN undefined_function THEN NULL;
    END;

    -- 3. create_student_with_profile
    -- The main signature is 12 args.
    -- (text, text, text, date, text, text, date, text, text, text, text, text)
    BEGIN
        ALTER FUNCTION public.create_student_with_profile(text, text, text, date, text, text, date, text, text, text, text, text) SET search_path = public, pg_temp;
    EXCEPTION WHEN undefined_function THEN NULL;
    END;

    -- Fallback: Check if there's a variant without medical_info (11 args)
    BEGIN
        ALTER FUNCTION public.create_student_with_profile(text, text, text, date, text, text, date, text, text, text, text) SET search_path = public, pg_temp;
    EXCEPTION WHEN undefined_function THEN NULL;
    END;
    
    -- Fallback: Check if there's a variant with just 4 args (some old version?)
    BEGIN
        ALTER FUNCTION public.create_student_with_profile(text, text, text, date) SET search_path = public, pg_temp;
    EXCEPTION WHEN undefined_function THEN NULL;
    END;

END $$;
