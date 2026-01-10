-- Verification: Count all tables after new migrations
DO $$
DECLARE
    table_rec RECORD;
    table_count INTEGER := 0;
BEGIN
    RAISE NOTICE '==================== UPDATED TABLE LIST ====================';
    FOR table_rec IN 
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
        ORDER BY table_name
    LOOP
        RAISE NOTICE '%', table_rec.table_name;
        table_count := table_count + 1;
    END LOOP;
    RAISE NOTICE '============================================================';
    RAISE NOTICE 'Total Tables Found: %', table_count;
    RAISE NOTICE 'Previous Count: 92';
    RAISE NOTICE 'New Tables Added: %', table_count - 92;
END $$;


