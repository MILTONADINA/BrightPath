const fs = require('fs');

const sourceFile = 'supabase/migrations/20240103000000_rpc_functions.sql';
const fixFile = 'supabase/migrations/20240104000003_fix_function_search_paths.sql';

const sourceContent = fs.readFileSync(sourceFile, 'utf8');
const fixContent = fs.readFileSync(fixFile, 'utf8');

// Parse fix file lines
const fixLines = fixContent.split('\n').filter(l => l.trim().length > 0);

let validLines = [];

fixLines.forEach(line => {
  // Extract function name from ALTER line
  // Matches: ALTER FUNCTION public.name(...)
  const match = line.match(/ALTER FUNCTION public\.(\w+)/);
  if (match) {
    const funcName = match[1];
    
    // Check if this function name exists in source content
    // This is a rough check. If the name isn't in source, it's definitely stale.
    // However, the issue might be signature mismatch.
    // Let's assume if it is in source, we keep it. 
    // BUT we saw 'create_student_with_profile' appearing twice. 
    // We need to pick the "correct" one. 
    
    // Simpler approach:
    // If a function name appears multiple times in the FIX file, 
    // we need to verify which arguments match the source.
    
    // Let's print duplicates to debug manually or try to match args.
    // Matching args is hard via regex.
    
    if (sourceContent.includes(`FUNCTION ${funcName}`) || sourceContent.includes(`FUNCTION public.${funcName}`)) {
        validLines.push(line);
    } else {
        console.log(`Skipping ${funcName} - not found in source migration`);
    }
  }
});

// Write distinct lines to avoid duplicates?
// If invalid overloads exist, they might both pass the "name exists" check.
// We need to resolve the duplication. 

const uniqueLines = [...new Set(validLines)];
// But if strict strings differ (different args), Set won't dedup.

// Manual override for known bad duplicates:
const linesToKeep = uniqueLines.filter(line => {
    // Filter out the stale create_student_with_profile
    if (line.includes('create_student_with_profile')) {
       // Check which one matches source?
       // Source is likely the one with "p_date_of_birth" earlier or later?
       // Let's just comment them out and let user handle or try to push strict one.
       // Actually, I'll read source file in next step to be sure.
       return true; 
    }
    return true;
});

// Recalculating based on file view I will do next.
console.log("Check logs for skippable lines");
