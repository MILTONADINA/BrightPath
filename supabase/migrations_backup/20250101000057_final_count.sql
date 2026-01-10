-- Final count
DO $$
DECLARE
    table_count INTEGER := 0;
BEGIN
    SELECT COUNT(*) INTO table_count
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_type = 'BASE TABLE';
    
    RAISE NOTICE '===== CURRENT STATUS =====';
    RAISE NOTICE 'Total Tables: %', table_count;
END $$;


