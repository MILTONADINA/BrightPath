const fs = require('fs');

const content = fs.readFileSync('src/integrations/supabase/types.ts', 'utf8');
const lines = content.split('\n');

let inTables = false;
let tableCount = 0;
let functionCount = 0;
let enumCount = 0;
let tables = [];
let functions = [];
let enums = [];

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];

  // Track Tables section
  if (line.match(/^\s+Tables:\s*\{/)) {
    inTables = true;
    continue;
  }

  // End of Tables section
  if (inTables && line.match(/^\s+\}$/)) {
    inTables = false;
    continue;
  }

  // Count tables
  if (inTables && line.match(/^\s+([a-z_][a-z0-9_]*):\s*\{/)) {
    const match = line.match(/^\s+([a-z_][a-z0-9_]*):\s*\{/);
    if (match) {
      tables.push(match[1]);
      tableCount++;
    }
  }

  // Count functions
  if (line.match(/^\s+Functions:\s*\{/)) {
    let j = i + 1;
    while (j < lines.length && !lines[j].match(/^\s+\}$/)) {
      if (lines[j].match(/^\s+([a-z_][a-z0-9_]*):\s*\{/)) {
        const match = lines[j].match(/^\s+([a-z_][a-z0-9_]*):\s*\{/);
        if (match) {
          functions.push(match[1]);
          functionCount++;
        }
      }
      j++;
    }
    break;
  }

  // Count enums
  if (line.match(/^\s+Enums:\s*\{/)) {
    let j = i + 1;
    while (j < lines.length && !lines[j].match(/^\s+\}$/)) {
      if (lines[j].match(/^\s+([a-z_][a-z0-9_]*):\s*\{/)) {
        const match = lines[j].match(/^\s+([a-z_][a-z0-9_]*):\s*\{/);
        if (match) {
          enums.push(match[1]);
          enumCount++;
        }
      }
      j++;
    }
  }
}

console.log('🗄️  SUPABASE DATABASE ANALYSIS');
console.log('=====================================');
console.log(`📊 Tables: ${tableCount}`);
console.log(`⚙️  Functions: ${functionCount}`);
console.log(`📝 Enums: ${enumCount}`);
console.log(`📄 Total Database Objects: ${tableCount + functionCount + enumCount}`);
console.log('');

if (tableCount > 0) {
  console.log('📋 SAMPLE TABLES:');
  tables.slice(0, 10).forEach(table => console.log(`   • ${table}`));
  if (tables.length > 10) {
    console.log(`   ... and ${tables.length - 10} more tables`);
  }
}

if (functionCount > 0) {
  console.log('\n🔧 SAMPLE FUNCTIONS:');
  functions.slice(0, 10).forEach(func => console.log(`   • ${func}`));
  if (functions.length > 10) {
    console.log(`   ... and ${functions.length - 10} more functions`);
  }
}
