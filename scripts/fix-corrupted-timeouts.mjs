#!/usr/bin/env node

/**
 * Fix corrupted timeout values in E2E test files
 * Replaces PowerShell code with proper timeout: 120000
 */

import fs from 'fs';
import path from 'path';

// Multiple patterns to catch all variations
const patterns = [
  // Pattern 1: Standard with quotes
  /\s+param\(\$m\)\s+\$val\s+=\s+\[int\]\$m\.Groups\[1\]\.Value;\s+if\s+\(\$val\s+-lt\s+120000\)\s+\{\s+'timeout:\s+120000'\s+\}\s+else\s+\{\s+\$m\.Value\s+\}\s+/g,
  // Pattern 2: With space before timeout
  /\s+param\(\$m\)\s+\$val\s+=\s+\[int\]\$m\.Groups\[1\]\.Value;\s+if\s+\(\$val\s+-lt\s+120000\)\s+\{\s+'\s+timeout:\s+120000'\s+\}\s+else\s+\{\s+\$m\.Value\s+\}\s+/g,
  // Pattern 3: Without quotes around timeout
  /\s+param\(\$m\)\s+\$val\s+=\s+\[int\]\$m\.Groups\[1\]\.Value;\s+if\s+\(\$val\s+-lt\s+120000\)\s+\{\s+timeout:\s+120000\s+\}\s+else\s+\{\s+\$m\.Value\s+\}\s+/g,
];

const replacement = ' timeout: 120000';

const corruptedFiles = [
  'e2e/dialog-accessibility.spec.ts',
  'e2e/mobile-forms.spec.ts',
  'e2e/mobile-navigation.spec.ts',
  'e2e/navigation.spec.ts',
  'e2e/offline.spec.ts',
  'e2e/onboarding.spec.ts',
  'e2e/payments.spec.ts',
  'e2e/pwa-install.spec.ts',
  'e2e/role-dashboards.spec.ts',
  'e2e/student-management.spec.ts',
  'e2e/verify-config.spec.ts',
];

let fixedCount = 0;

for (const file of corruptedFiles) {
  const filePath = path.resolve(process.cwd(), file);

  if (!fs.existsSync(filePath)) {
    console.log(`⚠️  File not found: ${file}`);
    continue;
  }

  let content = fs.readFileSync(filePath, 'utf8');
  const original = content;

  // Replace corrupted PowerShell code with proper timeout (try all patterns)
  for (const pattern of patterns) {
    content = content.replace(pattern, replacement);
  }

  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`✅ Fixed: ${file}`);
    fixedCount++;
  } else {
    console.log(`ℹ️  No changes needed: ${file}`);
  }
}

console.log(`\n📊 Fixed ${fixedCount} files`);

