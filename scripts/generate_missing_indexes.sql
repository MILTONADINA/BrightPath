-- Find unindexed foreign keys and generate CREATE INDEX statements
-- Logic: Find FKs where the first column is not the first column of any existing index.

SELECT format('CREATE INDEX IF NOT EXISTS %I ON %I.%I (%I);',
    'idx_' ||  
    -- Handle schema prefix in table name if present in regclass, simpler to just use tablename
    c.relname || '_' || a.attname,
    n.nspname,
    c.relname,
    a.attname
)
FROM pg_catalog.pg_constraint con
JOIN pg_catalog.pg_class c ON c.oid = con.conrelid
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid AND a.attnum = con.conkey[1]
WHERE con.contype = 'f' 
  AND n.nspname = 'public'
  AND NOT EXISTS (
    SELECT 1 
    FROM pg_catalog.pg_index i 
    WHERE i.indrelid = con.conrelid 
    -- Check if index starts with the FK column
    AND i.indkey[0] = con.conkey[1]
  )
ORDER BY c.relname, a.attname;
