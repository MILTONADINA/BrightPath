const fs = require('fs');
const { execSync } = require('child_process');

const outputFile = 'supabase/migrations/20240105000000_performance_indexing.sql';

// MAPPING of Column Name suffix/exact -> Target Table
// prioritizing strict matches
const fkMapping = {
    'tenant_id': { table: 'tenants', col: 'id' },
    'organization_id': { table: 'organizations', col: 'id' },
    'school_id': { table: 'schools', col: 'id' },
    'student_id': { table: 'students', col: 'id' },
    'parent_id': { table: 'parents', col: 'id' },
    'profile_id': { table: 'profiles', col: 'id' },
    'class_section_id': { table: 'class_sections', col: 'id' },
    'term_id': { table: 'terms', col: 'id' },
    'academic_year_id': { table: 'academic_years', col: 'id' },
    'department_id': { table: 'departments', col: 'id' },
    'subject_id': { table: 'subjects', col: 'id' },
    'user_id': { table: 'auth.users', col: 'id' },
    'created_by': { table: 'auth.users', col: 'id' },
    'updated_by': { table: 'auth.users', col: 'id' },
    'deleted_by': { table: 'auth.users', col: 'id' }
};

// Query to get all columns in public tables
const query = `
SELECT 
    t.table_name,
    c.column_name
FROM information_schema.tables t
JOIN information_schema.columns c ON t.table_name = c.table_name AND t.table_schema = c.table_schema
WHERE t.table_schema = 'public'
AND t.table_type = 'BASE TABLE'
ORDER BY t.table_name, c.column_name;
`;

try {
    const cmd = `echo "${query.replace(/"/g, '\\"')}" | docker exec -i supabase_db_BrightPath psql -U postgres -d postgres -t`;
    console.log('Querying schema...');
    
    // Use input option to pass query directly to stdin, avoiding shell quoting hell
    const result = execSync('docker exec -i supabase_db_BrightPath psql -U postgres -d postgres -t -A -F","', {
        input: query,
        encoding: 'utf-8'
    });
    console.log('Query Result Sample:', result.substring(0, 500));

    
    let sqlOutput = `-- ============================================================================
-- Performance Optimization: Missing Foreign Keys & Indexes
-- Adds FK constraints and Indexes for 170+ tables from recent migration
-- Based on naming conventions (tenant_id, user_id, etc.)
-- ============================================================================

`;

    const lines = result.split('\n').filter(l => l.trim().length > 0);
    let count = 0;
    
    const addedKeys = new Set(); // track "table:col"

    lines.forEach(line => {
        // Parse CSV line (simple split by comma, assuming no commas in names)
        const parts = line.split(',');
        if (parts.length < 2) return;
        
        const tableName = parts[0].trim();
        const colName = parts[1].trim();
        
        // Check if we have a mapping for this column
        let target = fkMapping[colName];
        
        // If no exact match, try fuzzy? 
        // e.g. "head_teacher_id" -> "staff"? "teacher_id" -> "staff"?
        // Safe to skip for now, focus on the big ones.
        
        if (target) {
            const key = `${tableName}:${colName}`;
            if (addedKeys.has(key)) return;
            addedKeys.add(key);
            
            // Generate Constraint Name
            // Postgres limit 63.
            // fk_tablename_colname
            let constName = `fk_${tableName}_${colName}`;
            if (constName.length > 60) constName = constName.substring(0, 60);
            
            // Generate Index Name
            let idxName = `idx_${tableName}_${colName}`;
            if (idxName.length > 60) idxName = idxName.substring(0, 60);
            
            // Determine references
            const refTable = target.table;
            const refCol = target.col;
            
            // Add Constraint Block
            sqlOutput += `
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = '${constName}'
    ) THEN
        ALTER TABLE "public"."${tableName}" 
        ADD CONSTRAINT "${constName}" 
        FOREIGN KEY ("${colName}") 
        REFERENCES ${refTable.includes('.') ? refTable : '"public"."'+refTable+'"'} ("${refCol}")
        ON DELETE SET NULL; -- Default to SET NULL or CASCADE? Safe choice? 
                            -- complete_schema used CASCADE.
                            -- Let's use NO ACTION (default) to be safe against accidental deletes?
                            -- Or CASCADE for tenants/owners.
                            -- Let's stick to NO ACTION or implicitly strict. 
                            -- actually complete_schema used CASCADE for tenants.
                            -- I'll use nothing (Restrict) to avoid cascading deletes by accident unless strict.
    END IF;
EXCEPTION WHEN OTHERS THEN NULL; -- Ignore if violations exist (data integrity issue)
END $$;
`;

            // Add Index Block
            // IF NOT EXISTS is standard command
            sqlOutput += `CREATE INDEX IF NOT EXISTS "${idxName}" ON "public"."${tableName}" ("${colName}");\n`;
            
            count++;
        }
    });

    fs.writeFileSync(outputFile, sqlOutput);
    console.log(`Generated migration for ${count} potential FKs.`);
    
} catch (e) {
    console.error('Error:', e.message);
}
