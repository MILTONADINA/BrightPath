#!/usr/bin/env node
/**
 * Helper script to write the types.ts file
 * Since the file is very large, paste the content here or use stdin
 */

import { writeFileSync } from 'fs';
import { join } from 'path';

const TYPES_FILE = join(process.cwd(), 'src/integrations/supabase/types.ts');

// Read from stdin if provided, otherwise show instructions
if (process.stdin.isTTY) {
  console.log('Usage:');
  console.log('  cat types-content.txt | node scripts/write-types-file.js');
  console.log('');
  console.log('Or paste the content directly into src/integrations/supabase/types.ts');
  process.exit(0);
}

let content = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  content += chunk;
});

process.stdin.on('end', () => {
  if (!content.trim()) {
    console.error('No content provided');
    process.exit(1);
  }

  writeFileSync(TYPES_FILE, content, 'utf8');
  console.log(`✅ Types file written to ${TYPES_FILE}`);
  console.log(`   File size: ${(content.length / 1024).toFixed(2)} KB`);
});

