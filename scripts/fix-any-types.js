#!/usr/bin/env node

/**
 * Batch fix script for @typescript-eslint/no-explicit-any errors
 * Replaces common `any` patterns with proper types
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Files to skip (test files, generated files, etc.)
const SKIP_PATTERNS = [
  /node_modules/,
  /\.test\./,
  /\.spec\./,
  /tests\//,
  /test\//,
  /supabase\/functions/,
  /types\.ts$/, // Auto-generated
];

// Common replacement patterns
const REPLACEMENTS = [
  // Error handlers: error: any -> error: unknown
  {
    pattern: /catch\s*\(\s*error:\s*any\s*\)/g,
    replacement: 'catch (error: unknown)',
    description: 'Error handlers'
  },
  {
    pattern: /onError:\s*\(error:\s*any\)/g,
    replacement: 'onError: (error: unknown)',
    description: 'onError handlers'
  },

  // Metadata fields: metadata?: any -> metadata?: Record<string, unknown>
  {
    pattern: /metadata\??:\s*any\b/g,
    replacement: 'metadata?: Record<string, unknown>',
    description: 'Metadata fields'
  },

  // Content fields: content: any -> content: Record<string, unknown> | string
  {
    pattern: /content:\s*any\b/g,
    replacement: 'content: Record<string, unknown> | string',
    description: 'Content fields'
  },

  // Device info: device_info?: any -> device_info?: Record<string, unknown>
  {
    pattern: /device_info\??:\s*any\b/g,
    replacement: 'device_info?: Record<string, unknown>',
    description: 'Device info fields'
  },

  // Payload: payload: any -> payload: Record<string, unknown>
  {
    pattern: /payload:\s*any\b/g,
    replacement: 'payload: Record<string, unknown>',
    description: 'Payload fields'
  },

  // Function parameters: (param: any) -> (param: unknown)
  {
    pattern: /\(\s*(\w+):\s*any\s*\)/g,
    replacement: (match, param) => `(${param}: unknown)`,
    description: 'Function parameters'
  },

  // Array types: any[] -> unknown[]
  {
    pattern: /:\s*any\[\]/g,
    replacement: ': unknown[]',
    description: 'Array types'
  },

  // Generic any in Record: Record<string, any> -> Record<string, unknown>
  {
    pattern: /Record<string,\s*any>/g,
    replacement: 'Record<string, unknown>',
    description: 'Record types'
  },

  // Supabase casts: (supabase as any) -> (supabase as Record<string, unknown>)
  {
    pattern: /\(supabase\s+as\s+any\)/g,
    replacement: '(supabase as Record<string, unknown>)',
    description: 'Supabase casts'
  },

  // Table casts: .from("table" as any) -> .from("table")
  {
    pattern: /\.from\(["']([^"']+)["']\s+as\s+any\)/g,
    replacement: (match, table) => `.from("${table}")`,
    description: 'Table name casts'
  },

  // RPC casts: .rpc('name' as any -> .rpc('name')
  {
    pattern: /\.rpc\(["']([^"']+)["']\s+as\s+any/g,
    replacement: (match, name) => `.rpc("${name}")`,
    description: 'RPC name casts'
  },

  // Generic extends: extends Record<string, any> -> extends Record<string, unknown>
  {
    pattern: /extends\s+Record<string,\s*any>/g,
    replacement: 'extends Record<string, unknown>',
    description: 'Generic extends'
  },

  // Context/data casts: } as any -> } as Record<string, unknown>
  {
    pattern: /\}\s+as\s+any\b/g,
    replacement: '} as Record<string, unknown>',
    description: 'Object casts'
  },

  // Variable declarations: const x: any = -> const x: unknown =
  {
    pattern: /const\s+(\w+):\s*any\s*=/g,
    replacement: 'const $1: unknown =',
    description: 'Variable declarations'
  },

  // Let declarations: let x: any = -> let x: unknown =
  {
    pattern: /let\s+(\w+):\s*any\s*=/g,
    replacement: 'let $1: unknown =',
    description: 'Let declarations'
  },

  // Function return types: : any => -> : unknown =>
  {
    pattern: /:\s*any\s*=>/g,
    replacement: ': unknown =>',
    description: 'Function return types'
  },
];

// Additional context-aware replacements that need file content analysis
function applyContextualReplacements(content, filePath) {
  let modified = content;

  // Fix error.message access in catch blocks - add type guard if missing
  const errorMessagePattern = /catch\s*\([^)]*error:\s*unknown[^)]*\)\s*\{([^}]*error\.message[^}]*)\}/gs;
  modified = modified.replace(errorMessagePattern, (match, block) => {
    if (block.includes('error instanceof Error')) {
      return match; // Already has proper type guard
    }
    // Add type guard before first error.message access
    const guardedBlock = block.replace(
      /(\s*)(error\.message)/g,
      '$1(error instanceof Error ? error.message : String(error))'
    );
    return match.replace(block, guardedBlock);
  });

  // Fix error.message in onError callbacks
  const onErrorPattern = /onError:\s*\(error:\s*unknown\)\s*=>\s*\{([^}]*error\.message[^}]*)\}/gs;
  modified = modified.replace(onErrorPattern, (match, block) => {
    if (block.includes('error instanceof Error')) {
      return match;
    }
    const guardedBlock = block.replace(
      /(\s*)(error\.message)/g,
      '$1(error instanceof Error ? error.message : String(error))'
    );
    return match.replace(block, guardedBlock);
  });

  return modified;
}

function shouldSkipFile(filePath) {
  return SKIP_PATTERNS.some(pattern => pattern.test(filePath));
}

function processFile(filePath) {
  if (shouldSkipFile(filePath)) {
    return { fixed: false, skipped: true };
  }

  let content = fs.readFileSync(filePath, 'utf8');
  const originalContent = content;
  let changes = 0;

  // Apply all replacements
  for (const { pattern, replacement, description } of REPLACEMENTS) {
    if (typeof replacement === 'function') {
      const newContent = content.replace(pattern, replacement);
      if (newContent !== content) {
        changes++;
        content = newContent;
      }
    } else {
      const newContent = content.replace(pattern, replacement);
      if (newContent !== content) {
        changes++;
        content = newContent;
      }
    }
  }

  // Apply contextual replacements
  const finalContent = applyContextualReplacements(content, filePath);
  if (finalContent !== content) {
    changes++;
    content = finalContent;
  }

  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf8');
    return { fixed: true, changes, skipped: false };
  }

  return { fixed: false, changes: 0, skipped: false };
}

function findTypeScriptFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);

  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      findTypeScriptFiles(filePath, fileList);
    } else if (file.endsWith('.ts') || file.endsWith('.tsx')) {
      fileList.push(filePath);
    }
  });

  return fileList;
}

function main() {
  const srcDir = path.join(__dirname, '..', 'src');
  const files = findTypeScriptFiles(srcDir);

  console.log(`Found ${files.length} TypeScript files to process...\n`);

  let totalFixed = 0;
  let totalSkipped = 0;
  let totalChanges = 0;
  const fixedFiles = [];

  files.forEach(file => {
    const result = processFile(file);
    if (result.skipped) {
      totalSkipped++;
    } else if (result.fixed) {
      totalFixed++;
      totalChanges += result.changes;
      fixedFiles.push(file);
      console.log(`✓ Fixed ${path.relative(srcDir, file)} (${result.changes} changes)`);
    }
  });

  console.log(`\n${'='.repeat(60)}`);
  console.log(`Summary:`);
  console.log(`  Files fixed: ${totalFixed}`);
  console.log(`  Files skipped: ${totalSkipped}`);
  console.log(`  Total changes: ${totalChanges}`);
  console.log(`  Files unchanged: ${files.length - totalFixed - totalSkipped}`);

  if (fixedFiles.length > 0) {
    console.log(`\nFixed files (first 20):`);
    fixedFiles.slice(0, 20).forEach(file => {
      console.log(`  - ${path.relative(srcDir, file)}`);
    });
    if (fixedFiles.length > 20) {
      console.log(`  ... and ${fixedFiles.length - 20} more`);
    }
  }
}

main();
