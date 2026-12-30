#!/usr/bin/env node
/**
 * Replaces all raw console.log() calls with prodConsole.log() and adds the import.
 * Skips test files, monitoring.ts, production-logger.ts, main.tsx.
 */
import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

const SKIP_PATTERNS = [
  '**/*.test.*',
  '**/*.spec.*',
  '**/tests/**',
  '**/monitoring.ts',
  '**/production-logger.ts',
  '**/main.tsx',
  '**/node_modules/**',
];

const IMPORT_LINE = 'import { prodConsole } from "@/lib/production-logger";';

async function main() {
  const files = await glob('src/**/*.{ts,tsx}', {
    cwd: '/Users/milton/Projects/BrightPath',
    absolute: true,
    ignore: SKIP_PATTERNS.map(p => `/Users/milton/Projects/BrightPath/${p}`),
  });

  let totalFixed = 0;
  let filesModified = 0;

  for (const file of files) {
    let content = fs.readFileSync(file, 'utf-8');

    // Count console.log occurrences (not console.warn or console.error — those are allowed)
    const logMatches = content.match(/\bconsole\.log\(/g);
    if (!logMatches || logMatches.length === 0) continue;

    const count = logMatches.length;

    // Replace console.log( with prodConsole.log(
    content = content.replace(/\bconsole\.log\(/g, 'prodConsole.log(');

    // Add import if not already present
    if (!content.includes('prodConsole') || !content.includes('production-logger')) {
      // Already has the import from replacement above, check if import line exists
      if (!content.includes('@/lib/production-logger')) {
        // Add import after the last import statement
        const lastImportIndex = content.lastIndexOf('\nimport ');
        if (lastImportIndex !== -1) {
          const endOfImportLine = content.indexOf('\n', lastImportIndex + 1);
          content = content.slice(0, endOfImportLine + 1) + IMPORT_LINE + '\n' + content.slice(endOfImportLine + 1);
        } else {
          // No imports found, add at top
          content = IMPORT_LINE + '\n' + content;
        }
      }
    }

    fs.writeFileSync(file, content, 'utf-8');
    totalFixed += count;
    filesModified++;
    console.log(`  ✓ ${path.relative('/Users/milton/Projects/BrightPath', file)} (${count} replacements)`);
  }

  console.log(`\nDone: ${filesModified} files modified, ${totalFixed} console.log → prodConsole.log`);
}

main().catch(console.error);
