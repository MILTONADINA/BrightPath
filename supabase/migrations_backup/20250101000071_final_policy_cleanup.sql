-- =====================================================
-- Migration #71: Final Duplicate Policy Cleanup
-- =====================================================
-- Targeted cleanup of specific tables with remaining duplicates

-- Based on the linter output, these tables need specific cleanup:
-- attendance_records, grades, academic_years, departments, grading_systems, bank_account_settings

-- Drop specific duplicate policies safely
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'attendance_records') THEN
        DROP POLICY IF EXISTS bypass_rls_attendance ON attendance_records;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'grades') THEN
        DROP POLICY IF EXISTS bypass_rls_grades ON grades;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'academic_years') THEN
        DROP POLICY IF EXISTS academic_years_authenticated_policy ON academic_years;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'departments') THEN
        DROP POLICY IF EXISTS departments_tenant_isolation ON departments;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'grading_systems') THEN
        DROP POLICY IF EXISTS grading_systems_tenant_isolation ON grading_systems;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'bank_account_settings') THEN
        DROP POLICY IF EXISTS bank_account_settings_tenant_isolation ON bank_account_settings;
    END IF;
END $$;

-- Drop any _tenant_policy that conflicts with tenant_polygon
DO $$
DECLARE
    rec RECORD;
BEGIN
    FOR rec IN 
        SELECT tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
        AND policyname LIKE '%\_authenticated\_policy'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', rec.policyname, rec.tablename);
        RAISE NOTICE 'Dropped %', rec.policyname;
    END LOOP;
END $$;

-- Final verification
DO $$
DECLARE
    dup_tables TEXT[];
    dup_count INTEGER;
BEGIN
    SELECT array_agg(tablename), COUNT(*)
    INTO dup_tables, dup_count
    FROM (
        SELECT tablename
        FROM pg_policies
        WHERE schemaname = 'public'
        GROUP BY tablename
        HAVING COUNT(*) > 1
    ) dups;
    
    RAISE NOTICE '';
    RAISE NOTICE '═══════════════════════════════════════';
    RAISE NOTICE '   FINAL DUPLICATE POLICY CHECK';
    RAISE NOTICE '═══════════════════════════════════════';
    
    IF dup_count = 0 OR dup_count IS NULL THEN
        RAISE NOTICE '✓✓✓ SUCCESS! No duplicate policies remain!';
    ELSE
        RAISE NOTICE '⚠ % tables still have duplicates:', dup_count;
        RAISE NOTICE 'Tables: %', array_to_string(dup_tables, ', ');
    END IF;
    
    RAISE NOTICE '═══════════════════════════════════════';
END $$;


