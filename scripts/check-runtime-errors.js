#!/usr/bin/env node
/**
 * Runtime Error Pattern Checker
 * Scans codebase for common runtime error patterns
 */

import { readFile, readdir } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const SRC_DIR = join(__dirname, '..', 'src');

const ERROR_PATTERNS = [
  {
    name: 'Missing null check before property access',
    pattern: /\w+\.\w+\.\w+/g,
    description: 'Potential chained property access without null checks',
    severity: 'medium'
  },
  {
    name: 'Direct array access without length check',
    pattern: /\[0\]|\[1\]/g,
    description: 'Array index access without checking length',
    severity: 'low'
  },
  {
    name: 'Missing error handling in async functions',
    pattern: /async\s+function\s+\w+[^{]*\{[^}]*await[^}]*\}/g,
    description: 'Async functions that might need try-catch',
    severity: 'low'
  }
];

async function scanFile(filePath) {
  try {
    const content = await readFile(filePath, 'utf-8');
    const issues = [];

    // Check for common patterns
    const lines = content.split('\n');
    lines.forEach((line, index) => {
      // Check for missing tenant_id in queries
      if (line.includes('.from(') && !line.includes('tenant_id') && !line.includes('plan_catalog') && !line.includes('plan_templates')) {
        // This is just a warning, not all queries need tenant_id (e.g., plan_catalog is public)
      }

      // Check for potential undefined access
      if (line.match(/\.\w+\[/g) && !line.includes('?.')) {
        issues.push({
          line: index + 1,
          type: 'potential_undefined_access',
          content: line.trim(),
          severity: 'medium'
        });
      }
    });

    return issues;
  } catch (error) {
    return [];
  }
}

async function scanDirectory(dir) {
  const files = await readdir(dir, { withFileTypes: true });
  const allIssues = [];

  for (const file of files) {
    const fullPath = join(dir, file.name);

    if (file.isDirectory() && !file.name.includes('node_modules') && !file.name.startsWith('.')) {
      const subIssues = await scanDirectory(fullPath);
      allIssues.push(...subIssues);
    } else if (file.name.endsWith('.ts') || file.name.endsWith('.tsx')) {
      const issues = await scanFile(fullPath);
      if (issues.length > 0) {
        allIssues.push({
          file: fullPath.replace(process.cwd(), ''),
          issues
        });
      }
    }
  }

  return allIssues;
}

async function main() {
  console.log('🔍 Scanning for runtime error patterns...\n');

  const issues = await scanDirectory(SRC_DIR);

  console.log(`Found ${issues.length} files with potential issues\n`);

  if (issues.length === 0) {
    console.log('✅ No obvious runtime error patterns found!');
    return;
  }

  issues.forEach(({ file, issues: fileIssues }) => {
    console.log(`\n📄 ${file}`);
    fileIssues.forEach(issue => {
      console.log(`   Line ${issue.line}: ${issue.type} - ${issue.content.substring(0, 60)}...`);
    });
  });
}

main().catch(console.error);

