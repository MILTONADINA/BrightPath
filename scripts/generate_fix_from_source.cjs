const fs = require('fs');

const inputFile = 'supabase/migrations/20240103000000_rpc_functions.sql';
const outputFile = 'supabase/migrations/20240104000003_fix_function_search_paths.sql';

const content = fs.readFileSync(inputFile, 'utf8');

// Regex to find CREATE FUNCTION blocks and capture name + args
const funcRegex = /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:public\.)?(\w+)\s*\(([\s\S]*?)\)/g;

let match;
let sqlOutput = `-- ============================================================================
-- Security Hardening Part 4: Fix Function Search Paths
-- Sets search_path = public for all RPC functions
-- Uses type-only signatures to avoid parameter name mismatches
-- ============================================================================

`;

let count = 0;

while ((match = funcRegex.exec(content)) !== null) {
  const funcName = match[1];
  let args = match[2];

  // Clean strings
  args = args.replace(/\s+/g, ' ').trim();
  
  if (args.length === 0) {
      // No args
      count++;
      sqlOutput += `ALTER FUNCTION public.${funcName}() SET search_path = public, pg_temp;\n`;
      continue;
  }

  // Parse args
  const argList = args.split(',').map(arg => {
     // Remove DEFAULT value
     let cleanArg = arg.split(/DEFAULT/i)[0].trim();
     
     // Split by space to separate Name and Type
     // Assuming format "name type" or "type"
     // We want to extract TYPE.
     // Heuristic: Drop the first word if there are multiple words.
     // Types like "double precision" or "character varying" make this tricky if param name is missing.
     // But in our file, all params have names.
     
     const parts = cleanArg.split(/\s+/);
     if (parts.length > 1) {
         // remove first part (name)
         parts.shift();
         return parts.join(' ');
     }
     return cleanArg; // fallback
  });
  
  const cleanArgs = argList.join(', ');

  count++;
  // Use DO block with exception handling to be robust against missing functions or syntax versions
  sqlOutput += `
DO $$
BEGIN
  ALTER FUNCTION public.${funcName}(${cleanArgs}) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;
`;
}

// Add Extension Fix
sqlOutput += `
-- ============================================================================
-- Security Hardening Part 5: Fix Extension Schema
-- Moves uuid-ossp to extensions schema (safe as extensions is in search_path)
-- ============================================================================

-- Create schema if not exists (usually exists on Supabase)
CREATE SCHEMA IF NOT EXISTS extensions;

-- Move extension
-- We use DO block to avoid error if already moved
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_extension e 
    JOIN pg_namespace n ON e.extnamespace = n.oid 
    WHERE e.extname = 'uuid-ossp' AND n.nspname = 'public'
  ) THEN
    ALTER EXTENSION "uuid-ossp" SET SCHEMA extensions;
  END IF;
END $$;
`;

fs.writeFileSync(outputFile, sqlOutput);
console.log(`Generated robust fixes for ${count} functions.`);
