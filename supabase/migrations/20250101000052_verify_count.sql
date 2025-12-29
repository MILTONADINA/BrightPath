-- Final count verification
DO $$
DECLARE
    table_count INTEGER := 0;
BEGIN
    SELECT COUNT(*) INTO table_count
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_type = 'BASE TABLE';
    
    RAISE NOTICE 'Total Tables: %', table_count;
    RAISE NOTICE 'Added in this round: %', table_count - 109;
END $$;


