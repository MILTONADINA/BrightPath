/**
 * Script to add error handling to pages missing it
 * Version 2 - More aggressive pattern matching
 * Run with: node scripts/add-error-states-v2.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pagesDir = path.join(__dirname, '../src/pages');

// Patterns
const hasDataFetchPattern = /useQuery\(|use[A-Z]\w+\(\)|data,\s*isLoading|isLoading,\s*error|data:\s*\w+/;
const hasErrorHandlingPattern = /ErrorState|AlertDescription|if\s*\(\s*error\s*\)|error\s*&&\s*\(|error\s*\?\s*\(/;
const hasLoadingCheck = /if\s*\(\s*isLoading\s*\)|isLoading\s*&&/;

const errorStateImport = 'import { ErrorState } from "@/components/shared/ErrorState";';

function getErrorBlock(pageName) {
  const title = pageName.replace(/([A-Z])/g, ' $1').replace(/^\s/, '').trim();
  return `
  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
`;
}

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  const fileName = path.basename(filePath, '.tsx');
  
  // Skip if already has error handling
  if (hasErrorHandlingPattern.test(content)) {
    return { status: 'skip', reason: 'already has error handling' };
  }
  
  // Skip if no data fetching patterns
  if (!hasDataFetchPattern.test(content)) {
    return { status: 'skip', reason: 'no data fetching' };
  }
  
  // Check if hooks destructure isLoading (common pattern)
  const hasIsLoading = /isLoading/.test(content);
  if (!hasIsLoading) {
    return { status: 'skip', reason: 'no isLoading destructured' };
  }
  
  let modified = false;
  let changes = [];
  
  // Add error to hook destructuring if not present
  // Pattern: { data, isLoading } = useSomething()
  const hookPattern = /(\{\s*(?:data|[a-z]+)(?:\s*:\s*[a-z]+)?(?:,\s*(?:data|is[A-Z][a-z]+|[a-z]+)(?:\s*:\s*[a-z]+)?)*\s*)(}\s*=\s*use[A-Z])/gi;
  
  if (!content.includes(', error }') && !content.includes(', error,') && !content.includes('error }')) {
    // Find hook destructuring and add error if missing
    const newContent = content.replace(hookPattern, (match, before, after) => {
      if (match.includes('error')) return match;
      // Add error before the closing brace
      return `${before.trim()}, error ${after}`;
    });
    
    if (newContent !== content) {
      content = newContent;
      modified = true;
      changes.push('added error to hook destructuring');
    }
  }
  
  // Add ErrorState import if not present
  if (!content.includes('ErrorState')) {
    const importPattern = /^(import\s+.*?from\s+["'].*?["'];?\s*?\n)/m;
    content = content.replace(importPattern, `$1${errorStateImport}\n`);
    modified = true;
    changes.push('added ErrorState import');
  }
  
  // Add error handling block before return if we have loading check
  if (hasLoadingCheck.test(content) && !content.includes('if (error)')) {
    // Insert after the loading check block
    const loadingBlockPattern = /(if\s*\(\s*isLoading\s*\)\s*\{[^}]+\}\s*\n)/;
    const matchResult = content.match(loadingBlockPattern);
    if (matchResult) {
      content = content.replace(loadingBlockPattern, `$1${getErrorBlock(fileName)}`);
      modified = true;
      changes.push('added error block after loading check');
    }
  }
  
  if (modified) {
    fs.writeFileSync(filePath, content, 'utf8');
    return { status: 'modified', changes };
  }
  
  return { status: 'skip', reason: 'no modification points found' };
}

function walkDir(dir, callback) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      walkDir(filePath, callback);
    } else if (file.endsWith('.tsx')) {
      callback(filePath);
    }
  }
}

// Main
const results = { modified: 0, skipped: 0, errors: 0 };
const modifiedFiles = [];

walkDir(pagesDir, (filePath) => {
  try {
    const result = processFile(filePath);
    if (result.status === 'modified') {
      results.modified++;
      modifiedFiles.push({
        file: path.relative(pagesDir, filePath),
        changes: result.changes
      });
    } else {
      results.skipped++;
    }
  } catch (err) {
    results.errors++;
    console.error(`Error processing ${filePath}:`, err.message);
  }
});

console.log('\n=== Error State Addition Results V2 ===');
console.log(`Modified: ${results.modified}`);
console.log(`Skipped: ${results.skipped}`);
console.log(`Errors: ${results.errors}`);

if (modifiedFiles.length > 0) {
  console.log('\nModified files:');
  modifiedFiles.slice(0, 50).forEach(f => console.log(`  - ${f.file}: ${f.changes.join(', ')}`));
  if (modifiedFiles.length > 50) {
    console.log(`  ... and ${modifiedFiles.length - 50} more`);
  }
}
