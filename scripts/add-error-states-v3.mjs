/**
 * Script to add error handling to remaining pages
 * Version 3 - Handles pages without error destructured
 * Run with: node scripts/add-error-states-v3.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pagesDir = path.join(__dirname, '../src/pages');

const hasDataFetchPattern = /useQuery\(|use[A-Z]\w+\(\)|isLoading/;
const hasErrorHandlingPattern = /ErrorState|if\s*\(\s*error\s*\)|error\s*&&(?!\s*toast)|error\s*\?\s*\(/;
const alreadyHasError = /, error\s*[,}]|error,|error\s*}/;

const errorStateImport = 'import { ErrorState } from "@/components/shared/ErrorState";';

function getErrorBlock() {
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
  
  // Skip if already has error handling
  if (hasErrorHandlingPattern.test(content)) {
    return { status: 'skip', reason: 'already has error handling' };
  }
  
  // Skip if no data fetching patterns
  if (!hasDataFetchPattern.test(content)) {
    return { status: 'skip', reason: 'no data fetching' };
  }
  
  let modified = false;
  const changes = [];
  
  // Add error to hook destructuring patterns if missing
  // Match: { something, isLoading } = useSomething()
  if (!alreadyHasError.test(content)) {
    // Pattern 1: { data, isLoading } = useHook()
    content = content.replace(
      /(\{\s*[^}]*)(,\s*isLoading\s*)(\}\s*=\s*use[A-Z])/g,
      (match, before, isLoadingPart, after) => {
        if (match.includes('error')) return match;
        changes.push('added error after isLoading');
        return `${before}${isLoadingPart.trim()}, error ${after}`;
      }
    );
    
    // Pattern 2: { isLoading, data } = useHook() - isLoading first
    content = content.replace(
      /(\{\s*isLoading[^}]*)(\}\s*=\s*use[A-Z])/g,
      (match, before, after) => {
        if (match.includes('error')) return match;
        changes.push('added error to destructuring');
        return `${before.trim()}, error ${after}`;
      }
    );
    
    if (changes.length > 0) modified = true;
  }
  
  // Add ErrorState import if not present
  if (!content.includes('ErrorState')) {
    // Add after last import
    const importLines = content.match(/^import\s+.*?from\s+["'].*?["'];?\s*$/gm);
    if (importLines && importLines.length > 0) {
      const lastImport = importLines[importLines.length - 1];
      content = content.replace(lastImport, `${lastImport}\n${errorStateImport}`);
      modified = true;
      changes.push('added ErrorState import');
    }
  }
  
  // Add error handling block after loading check
  if (!content.includes('if (error)') && content.includes('if (isLoading)')) {
    const loadingBlockPattern = /(if\s*\(\s*isLoading\s*\)\s*\{[^}]+\}\s*\n)/;
    if (loadingBlockPattern.test(content)) {
      content = content.replace(loadingBlockPattern, `$1${getErrorBlock()}`);
      modified = true;
      changes.push('added error block');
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

console.log('\n=== Error State Addition Results V3 ===');
console.log(`Modified: ${results.modified}`);
console.log(`Skipped: ${results.skipped}`);
console.log(`Errors: ${results.errors}`);

if (modifiedFiles.length > 0) {
  console.log('\nModified files:');
  modifiedFiles.forEach(f => console.log(`  - ${f.file}: ${f.changes.join(', ')}`));
}
