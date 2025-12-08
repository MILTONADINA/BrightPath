const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const { execSync } = require('child_process');

const outputFile = 'supabase/migrations/20240105000000_performance_indexing.sql';

// SIMPLIFIED QUERY
// Just find ALL Foreign Keys and the columns they use.
// We will rely on "CREATE INDEX IF NOT EXISTS" to be safe.
// Postgres doesn't easily let us check "is this column in ANY index?" without complex array logic.
// This query gets: Table Name | Column Name
const query = `
SELECT 
    c.conrelid::regclass::text as table_name,
    a.attname as column_name
FROM pg_constraint c
JOIN pg_attribute a ON a.attnum = ANY(c.conkey) AND a.attrelid = c.conrelid
WHERE c.contype = 'f'
-- Exclude internal schemas
AND c.conrelid::regclass::text NOT LIKE 'auth.%'
AND c.conrelid::regclass::text NOT LIKE 'storage.%'
AND c.conrelid::regclass::text NOT LIKE 'pg_%'
ORDER BY 1, 2;
`;

// Execute via Docker exec psql using pipe
try {
    const cmd = `echo "${query.replace(/"/g, '\\"')}" | docker exec -i supabase_db_BrightPath psql -U postgres -d postgres -t`;
    console.log('Executing query via pipe...');
    const result = execSync(cmd).toString();
    
    let sqlOutput = `-- ============================================================================
-- Performance Optimization: Index Foreign Keys
-- Recursively adds indexes to ALL foreign key columns.
-- Using IF NOT EXISTS to prevent duplicates if they already have one.
-- ============================================================================

`;

    const lines = result.split('\n').filter(l => l.trim().length > 0);
    let count = 0;
    const processed = new Set();

    lines.forEach(line => {
        const parts = line.split('|').map(p => p.trim());
        if (parts.length < 2) return;
        
        const tableName = parts[0]; // e.g. public.users
        const colName = parts[1];   // e.g. tenant_id
        
        // Skip common columns that might already be indexed or low cardinality? 
        // No, index everything for now.
        
        // Deduplicate key
        const key = `${tableName}:${colName}`;
        if (processed.has(key)) return;
        processed.add(key);
        
        // Generate index name: idx_tablename_colname
        // Strip schema and quotes for name generation
        const cleanTable = tableName.replace('public.', '').replace(/"/g, '');
        const cleanCol = colName.replace(/"/g, '');
        
        let idxName = `idx_${cleanTable}_${cleanCol}`;
        if (idxName.length > 60) idxName = idxName.substring(0, 60);

        sqlOutput += `CREATE INDEX IF NOT EXISTS "${idxName}" ON ${tableName} ("${colName}");\n`;
        count++;
    });
    
    fs.writeFileSync(outputFile, sqlOutput);
    console.log(`Generated indexes for ${count} foreign keys.`);
    console.log(`Output: ${outputFile}`);

} catch (e) {
    console.error('Error executing script:', e.message);
}
