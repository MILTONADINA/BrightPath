#!/usr/bin/env node
/**
 * Analyze table usage in codebase vs database schema
 */

import { readFile, readdir } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const SRC_DIR = join(__dirname, '..', 'src');
const MIGRATIONS_DIR = join(__dirname, '..', 'supabase', 'migrations');

const tableUsage = new Set();
const storageBuckets = new Set();

async function extractTablesFromFile(filePath) {
  try {
    const content = await readFile(filePath, 'utf-8');

    // Extract .from("table_name") patterns
    const fromMatches = content.matchAll(/\.from\(['"]([^'"]+)['"]\)/g);
    for (const match of fromMatches) {
      tableUsage.add(match[1]);
    }

    // Extract storage buckets
    const storageMatches = content.matchAll(/\.storage\.from\(['"]([^'"]+)['"]\)/g);
    for (const match of storageMatches) {
      storageBuckets.add(match[1]);
    }
  } catch (error) {
    // Ignore read errors
  }
}

async function scanDirectory(dir) {
  const files = await readdir(dir, { withFileTypes: true });

  for (const file of files) {
    const fullPath = join(dir, file.name);

    if (file.isDirectory() && !file.name.includes('node_modules') && !file.name.startsWith('.')) {
      await scanDirectory(fullPath);
    } else if (file.name.endsWith('.ts') || file.name.endsWith('.tsx')) {
      await extractTablesFromFile(fullPath);
    }
  }
}

async function getSchemaTables() {
  const schemaTables = new Set();
  const files = await readdir(MIGRATIONS_DIR);

  for (const file of files) {
    if (!file.endsWith('.sql')) continue;

    try {
      const content = await readFile(join(MIGRATIONS_DIR, file), 'utf-8');
      const matches = content.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(\w+)/gi);
      for (const match of matches) {
        schemaTables.add(match[1].toLowerCase());
      }
    } catch (error) {
      // Ignore read errors
    }
  }

  return schemaTables;
}

async function main() {
  console.log('🔍 Analyzing table usage in codebase...\n');

  await scanDirectory(SRC_DIR);
  const schemaTables = await getSchemaTables();

  // Convert to arrays and sort
  const usedTables = Array.from(tableUsage).sort();
  const definedTables = Array.from(schemaTables).sort();

  console.log(`📊 Found ${usedTables.length} unique tables used in codebase`);
  console.log(`📊 Found ${definedTables.length} unique tables in schema\n`);

  // Find tables used but not in schema
  const missingInSchema = usedTables.filter(t => !definedTables.includes(t.toLowerCase()));

  // Find tables in schema but not used
  const unusedInSchema = definedTables.filter(t => !usedTables.includes(t) && !usedTables.some(u => u.toLowerCase() === t));

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📋 TABLE USAGE ANALYSIS');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  if (missingInSchema.length > 0) {
    console.log(`❌ Tables used in code but NOT in schema (${missingInSchema.length}):`);
    missingInSchema.forEach(t => console.log(`   - ${t}`));
    console.log('');
  } else {
    console.log('✅ All tables used in codebase exist in schema!\n');
  }

  if (unusedInSchema.length > 0) {
    console.log(`ℹ️  Tables in schema but NOT used in code (${unusedInSchema.length}):`);
    unusedInSchema.slice(0, 20).forEach(t => console.log(`   - ${t}`));
    if (unusedInSchema.length > 20) {
      console.log(`   ... and ${unusedInSchema.length - 20} more`);
    }
    console.log('');
  }

  if (storageBuckets.size > 0) {
    console.log(`📦 Storage buckets used (${storageBuckets.size}):`);
    Array.from(storageBuckets).sort().forEach(b => console.log(`   - ${b}`));
    console.log('');
  }

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  if (missingInSchema.length === 0) {
    console.log('✅ Schema alignment: PERFECT - All codebase tables exist in schema!');
    process.exit(0);
  } else {
    console.log('⚠️  Schema alignment: ISSUES FOUND - Some tables missing from schema');
    process.exit(1);
  }
}

main().catch(console.error);

