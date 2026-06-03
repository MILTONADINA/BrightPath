/**
 * Script to add error handling to pages missing it
 * Run with: node scripts/add-error-states.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pagesDir = path.join(__dirname, '../src/pages');

// Patterns to detect
const hasDataFetchPattern = /useQuery|data:\s*\w+.*isLoading|isLoading.*data/;
const hasErrorHandlingPattern = /ErrorState|AlertDescription|if\s*\(\s*error|error\s*&&|toast\.error/;
const hasErrorDestructured = /{\s*[^}]*error[^}]*}\s*=\s*use/;
const importLoadingSpinner = /import.*LoadingSpinner.*from/;

// The ErrorState import line to add
const errorStateImport = 'import { ErrorState } from "@/components/shared/ErrorState";';

// Error handling block template (needs to be inserted after hooks but before return)
function getErrorBlock(pageName) {
  const title = pageName.replace(/([A-Z])/g, ' $1').trim();
  return `
  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load ${title.toLowerCase()}"
        message="Please try again or contact support."
      />
    );
  }`;
}

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  const fileName = path.basename(filePath, '.tsx');
  
  // Skip if already has error handling
  if (hasErrorHandlingPattern.test(content)) {
    return { status: 'skip', reason: 'already has error handling' };
  }
  
  // Skip if no data fetching
  if (!hasDataFetchPattern.test(content)) {
    return { status: 'skip', reason: 'no data fetching' };
  }
  
  // Check if error is already destructured
  if (!hasErrorDestructured.test(content)) {
    return { status: 'skip', reason: 'error not destructured from hook' };
  }
  
  let modified = false;
  
  // Add ErrorState import if not present
  if (!content.includes('ErrorState')) {
    // Find a good place to add import (after other shared component imports)
    if (importLoadingSpinner.test(content)) {
      content = content.replace(
        /(import.*LoadingSpinner.*from.*["'];?\r?\n)/,
        `$1${errorStateImport}\n`
      );
      modified = true;
    } else {
      // Add after first import
      content = content.replace(
        /(import.*from.*["'];?\r?\n)/,
        `$1${errorStateImport}\n`
      );
      modified = true;
    }
  }
  
  // Add error handling block before the return statement but after hooks
  // Look for the pattern: hooks ending, then return (
  const returnMatch = content.match(/(\n\s*)(return\s*\()/);
  if (returnMatch && !content.includes('if (error) {')) {
    const indent = returnMatch[1];
    const errorBlock = getErrorBlock(fileName);
    content = content.replace(
      returnMatch[0],
      `\n${errorBlock}\n${indent}${returnMatch[2]}`
    );
    modified = true;
  }
  
  if (modified) {
    fs.writeFileSync(filePath, content, 'utf8');
    return { status: 'modified' };
  }
  
  return { status: 'skip', reason: 'no changes needed' };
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

// Main execution
const results = { modified: 0, skipped: 0, errors: 0 };
const modifiedFiles = [];

walkDir(pagesDir, (filePath) => {
  try {
    const result = processFile(filePath);
    if (result.status === 'modified') {
      results.modified++;
      modifiedFiles.push(path.relative(pagesDir, filePath));
    } else {
      results.skipped++;
    }
  } catch (err) {
    results.errors++;
    console.error(`Error processing ${filePath}:`, err.message);
  }
});

console.log('\n=== Error State Addition Results ===');
console.log(`Modified: ${results.modified}`);
console.log(`Skipped: ${results.skipped}`);
console.log(`Errors: ${results.errors}`);

if (modifiedFiles.length > 0) {
  console.log('\nModified files:');
  modifiedFiles.forEach(f => console.log(`  - ${f}`));
}
