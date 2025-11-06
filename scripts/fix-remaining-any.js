#!/usr/bin/env node
/**
 * Enhanced script to fix remaining `any` types in source files
 * Excludes test files and generated files
 */

import { readFileSync, writeFileSync, readdirSync, statSync } from 'fs';
import { join, extname } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

const EXCLUDE_DIRS = ['node_modules', '.git', 'dist', 'build', '.next', 'coverage'];
const EXCLUDE_FILES = ['types.ts', 'setup-tests.ts'];
const EXCLUDE_PATTERNS = [/\.test\./, /\.spec\./, /\.e2e\./, /types\.ts$/];

function shouldProcessFile(filePath) {
  const relativePath = filePath.replace(projectRoot, '').replace(/\\/g, '/');

  // Skip test files
  if (EXCLUDE_PATTERNS.some(pattern => pattern.test(relativePath))) {
    return false;
  }

  // Skip specific files
  if (EXCLUDE_FILES.some(name => relativePath.includes(name))) {
    return false;
  }

  // Skip if in excluded directories
  const parts = relativePath.split('/');
  if (parts.some(part => EXCLUDE_DIRS.includes(part))) {
    return false;
  }

  return true;
}

function fixFile(filePath) {
  try {
    let content = readFileSync(filePath, 'utf-8');
    const originalContent = content;
    let changes = 0;

    // Fix common patterns
    const patterns = [
      // Function parameters
      { regex: /(\w+)\s*:\s*any\s*(\||,|\)|;)/g, replace: (match, name, suffix) => `${name}: unknown${suffix}` },

      // Variable declarations
      { regex: /(const|let|var)\s+(\w+)\s*:\s*any(\s*=|;)/g, replace: (match, decl, name, suffix) => `${decl} ${name}: unknown${suffix}` },

      // Return types
      { regex: /\)\s*:\s*any\s*(\{|=>)/g, replace: (match, suffix) => `): unknown${suffix}` },

      // Array types
      { regex: /:\s*any\[\]/g, replace: ': unknown[]' },

      // Type assertions (more specific)
      { regex: /as\s+any(\s|\)|,|;)/g, replace: (match, suffix) => `as unknown${suffix}` },

      // Interface properties
      { regex: /(\w+)\s*:\s*any\s*;/g, replace: (match, name) => `${name}: unknown;` },

      // Object destructuring
      { regex: /\{([^}]+)\}\s*:\s*any/g, replace: (match, props) => `{${props}}: Record<string, unknown>` },
    ];

    patterns.forEach(({ regex, replace }) => {
      const newContent = content.replace(regex, replace);
      if (newContent !== content) {
        changes += (content.match(regex) || []).length;
        content = newContent;
      }
    });

    // Fix specific patterns that need context
    // Fix: data as any
    content = content.replace(/data\s+as\s+any(\s|\)|,|;)/g, (match, suffix) => {
      // Check if it's a Supabase result
      if (content.includes('supabase') && content.includes('from')) {
        return `data as Record<string, unknown>${suffix}`;
      }
      return `data as unknown${suffix}`;
    });

    // Fix: result as any
    content = content.replace(/result\s+as\s+any(\s|\)|,|;)/g, 'result as Record<string, unknown>$1');

    // Fix: error as any
    content = content.replace(/error\s+as\s+any(\s|\)|,|;)/g, 'error as unknown$1');

    // Fix: params as any
    content = content.replace(/params\s+as\s+any(\s|\)|,|;)/g, 'params as Record<string, unknown>$1');

    // Fix: options as any
    content = content.replace(/options\s+as\s+any(\s|\)|,|;)/g, 'options as Record<string, unknown>$1');

    if (content !== originalContent) {
      writeFileSync(filePath, content, 'utf-8');
      return changes;
    }

    return 0;
  } catch (error) {
    console.error(`Error processing ${filePath}:`, error.message);
    return 0;
  }
}

function getAllFiles(dir, fileList = []) {
  const files = readdirSync(dir);

  files.forEach(file => {
    const filePath = join(dir, file);
    const stat = statSync(filePath);

    if (stat.isDirectory()) {
      if (!EXCLUDE_DIRS.includes(file)) {
        getAllFiles(filePath, fileList);
      }
    } else if (['.ts', '.tsx', '.js', '.jsx'].includes(extname(file))) {
      if (shouldProcessFile(filePath)) {
        fileList.push(filePath);
      }
    }
  });

  return fileList;
}

function main() {
  const srcDir = join(projectRoot, 'src');
  const files = getAllFiles(srcDir);

  console.log(`Found ${files.length} files to process...`);

  let totalChanges = 0;
  let fixedFiles = 0;

  files.forEach(file => {
    const changes = fixFile(file);
    if (changes > 0) {
      fixedFiles++;
      totalChanges += changes;
      console.log(`Fixed ${file.replace(projectRoot, '')}: ${changes} changes`);
    }
  });

  console.log(`\nSummary:`);
  console.log(`  Files fixed: ${fixedFiles}`);
  console.log(`  Total changes: ${totalChanges}`);
}

main();

