/**
 * Comprehensive Deep Compatibility Audit Script
 * Checks compatibility between frontend, backend, and database
 * Version 2.0 - Enhanced with detailed reporting
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Extract table names from migrations
// NOTE: Migrations directory removed - this function now returns empty array
function extractTablesFromMigrations() {
  const migrationsDir = path.join(__dirname, '../supabase/migrations');
  if (!fs.existsSync(migrationsDir)) {
    console.warn('⚠️  Migrations directory not found. Skipping database table extraction.');
    return [];
  }
  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();
  const tables = new Set();

  files.forEach(file => {
    const content = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    // Match CREATE TABLE statements (including IF NOT EXISTS)
    const createTableRegex = /CREATE TABLE (?:IF NOT EXISTS )?([a-z_]+)/gi;
    let match;
    while ((match = createTableRegex.exec(content)) !== null) {
      tables.add(match[1]);
    }
  });

  return Array.from(tables).sort();
}

// Extract table references from frontend hooks
function extractTableReferencesFromHooks() {
  const hooksDir = path.join(__dirname, '../src/hooks');
  const files = fs.readdirSync(hooksDir).filter(f => f.endsWith('.ts') || f.endsWith('.tsx'));
  const tableRefs = new Set();

  files.forEach(file => {
    try {
      const content = fs.readFileSync(path.join(hooksDir, file), 'utf8');
      // Match .from('table_name') or .from("table_name")
      const fromRegex = /\.from\(['"]([^'"]+)['"]\)/g;
      let match;
      while ((match = fromRegex.exec(content)) !== null) {
        // Skip storage buckets (contain hyphens)
        if (!match[1].includes('-')) {
          tableRefs.add(match[1]);
        }
      }
    } catch (err) {
      // Skip files that can't be read
    }
  });

  return Array.from(tableRefs).sort();
}

// Extract RPC function calls
function extractRPCFunctions() {
  const hooksDir = path.join(__dirname, '../src/hooks');
  const files = fs.readdirSync(hooksDir).filter(f => f.endsWith('.ts') || f.endsWith('.tsx'));
  const rpcCalls = new Set();

  files.forEach(file => {
    try {
      const content = fs.readFileSync(path.join(hooksDir, file), 'utf8');
      // Match .rpc('function_name') or .rpc("function_name") or supabase.rpc(...)
      const rpcRegex = /\.rpc\(['"]([^'"]+)['"]|supabase\.rpc\(['"]([^'"]+)['"]/g;
      let match;
      while ((match = rpcRegex.exec(content)) !== null) {
        const funcName = match[1] || match[2];
        if (funcName) rpcCalls.add(funcName);
      }
    } catch (err) {
      // Skip files that can't be read
    }
  });

  return Array.from(rpcCalls).sort();
}

// Extract RPC functions from migrations
// NOTE: Migrations directory removed - this function now returns empty array
function extractRPCFunctionsFromMigrations() {
  const migrationsDir = path.join(__dirname, '../supabase/migrations');
  if (!fs.existsSync(migrationsDir)) {
    console.warn('⚠️  Migrations directory not found. Skipping RPC function extraction.');
    return [];
  }
  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();
  const functions = new Set();

  files.forEach(file => {
    const content = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    // Match CREATE FUNCTION statements
    const createFunctionRegex = /CREATE (?:OR REPLACE )?FUNCTION ([a-z_]+)/gi;
    let match;
    while ((match = createFunctionRegex.exec(content)) !== null) {
      functions.add(match[1]);
    }
  });

  return Array.from(functions).sort();
}

// Extract column references from hooks
function extractColumnReferences() {
  const hooksDir = path.join(__dirname, '../src/hooks');
  const files = fs.readdirSync(hooksDir).filter(f => f.endsWith('.ts') || f.endsWith('.tsx'));
  const columnRefs = new Map(); // table -> Set of columns

  files.forEach(file => {
    try {
      const content = fs.readFileSync(path.join(hooksDir, file), 'utf8');
      // Match .select('column1, column2') or .select("column1, column2")
      const selectRegex = /\.select\(['"]([^'"]+)['"]\)/g;
      let match;
      while ((match = selectRegex.exec(content)) !== null) {
        const selectClause = match[1];
        // Extract table name from previous .from() call
        const fromMatch = content.substring(0, match.index).match(/\.from\(['"]([^'"]+)['"]\)/);
        if (fromMatch) {
          const tableName = fromMatch[1];
          if (!columnRefs.has(tableName)) {
            columnRefs.set(tableName, new Set());
          }
          // Parse columns from select clause (basic parsing)
          const columns = selectClause.split(',').map(c => c.trim().split('(')[0].split('!')[0].trim());
          columns.forEach(col => {
            if (col && !col.includes('*')) {
              columnRefs.get(tableName).add(col);
            }
          });
        }
      }
    } catch (err) {
      // Skip files that can't be read
    }
  });

  return columnRefs;
}

// Main audit function
function runComprehensiveAudit() {
  console.log('🔍 Running Comprehensive Deep Compatibility Audit...\n');

  const dbTables = extractTablesFromMigrations();
  const frontendTables = extractTableReferencesFromHooks();
  const frontendRPCs = extractRPCFunctions();
  const dbRPCs = extractRPCFunctionsFromMigrations();
  const columnRefs = extractColumnReferences();

  console.log(`📊 Statistics:`);
  console.log(`   Database Tables: ${dbTables.length}`);
  console.log(`   Frontend Table References: ${frontendTables.length}`);
  console.log(`   Frontend RPC Calls: ${frontendRPCs.length}`);
  console.log(`   Database RPC Functions: ${dbRPCs.length}`);
  console.log(`   Tables with Column References: ${columnRefs.size}\n`);

  // Check for tables referenced in frontend but not in database
  const missingTables = frontendTables.filter(t => !dbTables.includes(t));
  if (missingTables.length > 0) {
    console.log('❌ Tables referenced in frontend but NOT in database:');
    missingTables.forEach(t => console.log(`   - ${t}`));
    console.log('');
  } else {
    console.log('✅ All frontend table references exist in database\n');
  }

  // Check for RPC functions called in frontend but not in database
  const missingRPCs = frontendRPCs.filter(f => !dbRPCs.includes(f));
  if (missingRPCs.length > 0) {
    console.log('❌ RPC functions called in frontend but NOT in database:');
    missingRPCs.forEach(f => console.log(`   - ${f}`));
    console.log('');
  } else {
    console.log('✅ All frontend RPC calls exist in database\n');
  }

  // Check for unused tables (in database but not referenced in frontend)
  const unusedTables = dbTables.filter(t => !frontendTables.includes(t));
  if (unusedTables.length > 0) {
    console.log(`ℹ️  Tables in database but not referenced in hooks (${unusedTables.length}):`);
    console.log('   (This is normal - many tables are used in components or edge functions)');
    if (unusedTables.length <= 20) {
      unusedTables.forEach(t => console.log(`   - ${t}`));
    } else {
      console.log(`   ... and ${unusedTables.length - 20} more`);
    }
    console.log('');
  }

  // Check for unused RPC functions
  const unusedRPCs = dbRPCs.filter(f => !frontendRPCs.includes(f));
  if (unusedRPCs.length > 0) {
    console.log(`ℹ️  RPC functions in database but not called in hooks (${unusedRPCs.length}):`);
    console.log('   (This is normal - some functions may be called from components or edge functions)');
    if (unusedRPCs.length <= 10) {
      unusedRPCs.forEach(f => console.log(`   - ${f}`));
    } else {
      console.log(`   ... and ${unusedRPCs.length - 10} more`);
    }
    console.log('');
  }

  // Summary
  console.log('📋 Summary:');
  const allCompatible = missingTables.length === 0 && missingRPCs.length === 0;
  console.log(`   ✅ Compatible: ${allCompatible ? 'YES' : 'NO'}`);
  if (allCompatible) {
    console.log('   🎉 Frontend and database are FULLY COMPATIBLE!');
    console.log('   🎉 All tables exist!');
    console.log('   🎉 All RPC functions exist!');
  } else {
    console.log(`   ⚠️  Found ${missingTables.length} missing tables and ${missingRPCs.length} missing RPC functions`);
  }

  // Detailed report
  console.log('\n📄 Detailed Report:');
  console.log(`   Total Database Tables: ${dbTables.length}`);
  console.log(`   Total Frontend Table References: ${frontendTables.length}`);
  console.log(`   Missing Tables: ${missingTables.length}`);
  console.log(`   Total Database RPC Functions: ${dbRPCs.length}`);
  console.log(`   Total Frontend RPC Calls: ${frontendRPCs.length}`);
  console.log(`   Missing RPC Functions: ${missingRPCs.length}`);

  return {
    compatible: allCompatible,
    missingTables,
    missingRPCs,
    dbTablesCount: dbTables.length,
    frontendTablesCount: frontendTables.length,
    dbRPCsCount: dbRPCs.length,
    frontendRPCsCount: frontendRPCs.length,
  };
}

// Run the audit
const result = runComprehensiveAudit();

// Exit with appropriate code
process.exit(result.compatible ? 0 : 1);

