const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const { execSync } = require('child_process');

const outputFile = 'supabase/migrations/20240105000000_performance_indexing.sql';

// Query to find unindexed foreign keys
// This query checks for FK constraints where the columns (in order) do not match the start of any index.
const query = `
WITH unindexed_fks AS (
    SELECT
        c.conname AS constraint_name,
        c.conrelid::regclass AS table_name,
        a.attname AS column_name,
        Replace(Replace(c.conrelid::regclass::text, '"', ''), 'public.', '') as simple_table_name
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attnum = ANY(c.conkey) AND a.attrelid = c.conrelid
    WHERE c.contype = 'f'
    AND NOT EXISTS (
        SELECT 1
        FROM pg_index i
        WHERE i.indrelid = c.conrelid
        AND a.attnum = i.indkey[0] -- Check if column is the FIRST column in index
    )
    AND c.conrelid::regclass::text NOT LIKE 'auth.%' -- Skip auth schema if accessible
    AND c.conrelid::regclass::text NOT LIKE 'storage.%'
    AND c.conrelid::regclass::text NOT LIKE 'pg_%'
)
SELECT DISTINCT table_name, column_name, simple_table_name
FROM unindexed_fks
ORDER BY table_name, column_name;
`;

// Execute via Docker exec psql using pipe to avoid quoting issues
try {
    const cmd = `echo "${query.replace(/"/g, '\\"')}" | docker exec -i supabase_db_BrightPath psql -U postgres -d postgres -t`;
    console.log('Executing query via pipe...');
    const result = execSync(cmd).toString();
    
    let sqlOutput = `-- ============================================================================
-- Performance Optimization: Index Foreign Keys
-- Adds indexes to specific columns involved in foreign keys that are currently unindexed
-- This addresses Supabase Performance Advisor warnings (approx 600+)
-- ============================================================================

`;

    const lines = result.split('\n').filter(l => l.trim().length > 0);
    let count = 0;

    lines.forEach(line => {
        const parts = line.split('|').map(p => p.trim());
        if (parts.length < 3) return;
        
        const tableName = parts[0];
        const colName = parts[1];
        const simpleName = parts[2]; // stripped of quotes and public.

        // Sanitize name for index
        const idxName = `idx_${simpleName}_${colName}`;
        
        // Truncate if too long (pg limit is 63 chars usually)
        let safeIdxName = idxName;
        if (safeIdxName.length > 60) {
             safeIdxName = safeIdxName.substring(0, 60);
        }

        sqlOutput += `CREATE INDEX IF NOT EXISTS "${safeIdxName}" ON ${tableName} ("${colName}");\n`;
        count++;
    });
    
    fs.writeFileSync(outputFile, sqlOutput);
    console.log(`Generated indexes for ${count} foreign keys.`);
    console.log(`Output: ${outputFile}`);

} catch (e) {
    console.error('Error executing script:', e.message);
}
