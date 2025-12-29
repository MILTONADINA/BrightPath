#!/usr/bin/env node

/**
 * Check for direct database calls in frontend code
 * This script will be used in CI to prevent regressions
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Patterns to check for direct DB calls
const FORBIDDEN_PATTERNS = [
  /supabase\.from\s*\(/g,
  /\.from\s*\(\s*['"`]/g,
  /supabase\.rpc\s*\(/g,
  /\.rpc\s*\(\s*['"`]/g,
];

// Allowed files (exceptions)
const ALLOWED_FILES = [
  'src/integrations/supabase/client.ts',
  'src/contexts/AuthContext.tsx', // For auth-only operations
  'src/tests/', // Test files
  'src/lib/auth/', // Auth utilities
];

// Colors for console output
const colors = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
};

function isAllowedFile(filePath) {
  return ALLOWED_FILES.some(allowed => {
    return filePath.includes(allowed) || filePath.startsWith(allowed);
  });
}

function checkFile(filePath) {
  if (!filePath.endsWith('.ts') && !filePath.endsWith('.tsx')) {
    return { violations: [], isValid: true };
  }

  if (isAllowedFile(filePath)) {
    return { violations: [], isValid: true };
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const violations = [];

  FORBIDDEN_PATTERNS.forEach(pattern => {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const lineNumber = content.substring(0, match.index).split('\n').length;
      const line = lines[lineNumber - 1];
      
      violations.push({
        pattern: pattern.source,
        line: lineNumber,
        content: line.trim(),
      });
    }
  });

  return {
    violations,
    isValid: violations.length === 0,
  };
}

function walkDirectory(dir, results = []) {
  const files = fs.readdirSync(dir);

  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      // Skip node_modules and other build directories
      if (!['node_modules', 'dist', 'build', '.git'].includes(file)) {
        walkDirectory(filePath, results);
      }
    } else {
      results.push(filePath);
    }
  });

  return results;
}

function main() {
  console.log(`${colors.blue}🔍 Checking for direct database calls in frontend...${colors.reset}\n`);

  const srcPath = path.join(__dirname, '..', 'src');
  const files = walkDirectory(srcPath);
  
  let totalViolations = 0;
  let filesWithViolations = 0;

  files.forEach(filePath => {
    const result = checkFile(filePath);
    
    if (!result.isValid) {
      filesWithViolations++;
      const relativePath = path.relative(process.cwd(), filePath);
      
      console.log(`${colors.red}❌ ${relativePath}${colors.reset}`);
      
      result.violations.forEach(violation => {
        console.log(`   Line ${violation.line}: ${violation.content}`);
        console.log(`   ${colors.yellow}Pattern: ${violation.pattern}${colors.reset}\n`);
        totalViolations++;
      });
    }
  });

  console.log(`\n${colors.blue}📊 Summary:${colors.reset}`);
  console.log(`Files checked: ${files.length}`);
  console.log(`Files with violations: ${filesWithViolations}`);
  console.log(`Total violations: ${totalViolations}`);

  if (totalViolations === 0) {
    console.log(`\n${colors.green}✅ No direct database calls found!${colors.reset}`);
    process.exit(0);
  } else {
    console.log(`\n${colors.red}❌ Found ${totalViolations} direct database calls!${colors.reset}`);
    console.log(`${colors.yellow}These must be migrated to use backend APIs.${colors.reset}`);
    process.exit(1);
  }
}

main();
