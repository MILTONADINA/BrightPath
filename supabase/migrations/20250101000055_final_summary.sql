-- Final comprehensive count
DO $$
DECLARE
    table_count INTEGER := 0;
BEGIN
    SELECT COUNT(*) INTO table_count
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_type = 'BASE TABLE';
    
    RAISE NOTICE '========================================';
    RAISE NOTICE 'MIGRATION COMPLETE!';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Total Tables: %', table_count;
    RAISE NOTICE 'Starting Count: 92';
    RAISE NOTICE 'First Round Added: 17 (Asset, Boarding, Quizzes, Forums, Discipline, Alumni)';
    RAISE NOTICE 'Second Round Added: 12 (Tertiary, Library, Reports, Transport, HR)';
    RAISE NOTICE 'Third Round Added: 6 (Activities, Certificates, Counseling)';
    RAISE NOTICE 'Total Added: %', table_count - 92;
    RAISE NOTICE '========================================';
END $$;


