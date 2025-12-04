#!/usr/bin/env node
/**
 * Run E2E tests in small batches incrementally
 * This prevents timeouts and allows for easier debugging
 */

import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = dirname(__dirname);

// Define test batches
const batches = [
  { name: 'Batch 1: Config Verification', files: ['e2e/verify-config.spec.ts'] },
  { name: 'Batch 2: Authentication', files: ['e2e/auth.spec.ts'] },
  { name: 'Batch 3: Critical Paths', files: ['e2e/critical-paths.spec.ts'] },
  { name: 'Batch 4: Dashboard', files: ['e2e/dashboard.spec.ts'] },
  { name: 'Batch 5: Student Management', files: ['e2e/student-management.spec.ts'] },
  { name: 'Batch 6: Navigation', files: ['e2e/navigation.spec.ts'] },
  { name: 'Batch 7: Payments', files: ['e2e/payments.spec.ts'] },
  { name: 'Batch 8: Onboarding', files: ['e2e/onboarding.spec.ts'] },
  { name: 'Batch 9: Offline', files: ['e2e/offline.spec.ts'] },
  { name: 'Batch 10: Role Dashboards', files: ['e2e/role-dashboards.spec.ts'] },
  { name: 'Batch 11: Mobile Tests', files: ['e2e/mobile.spec.ts', 'e2e/mobile-forms.spec.ts', 'e2e/mobile-navigation.spec.ts'] },
  { name: 'Batch 12: PWA & Dialog Accessibility', files: ['e2e/pwa-install.spec.ts', 'e2e/dialog-accessibility.spec.ts'] },
  { name: 'Batch 13: Visual Regression', files: ['e2e/visual-regression.spec.ts'] },
];

const results = {
  passed: [],
  failed: [],
  total: 0,
};

console.log('🚀 Running E2E Tests in Small Batches\n');
console.log('='.repeat(60));

for (let i = 0; i < batches.length; i++) {
  const batch = batches[i];
  const batchNum = i + 1;

  console.log(`\n📦 ${batch.name} (${batchNum}/${batches.length})`);
  console.log(`   Files: ${batch.files.join(', ')}`);
  console.log('-'.repeat(60));

  try {
    const filesArg = batch.files.join(' ');
    const command = `npx playwright test ${filesArg} --project=chromium --workers=1 --reporter=list`;

    console.log(`   Running: ${command}`);

    execSync(command, {
      cwd: projectRoot,
      stdio: 'inherit',
      timeout: 300000, // 5 minutes per batch
    });

    results.passed.push(batch.name);
    console.log(`   ✅ PASSED`);
    results.total++;
  } catch (error) {
    results.failed.push({ name: batch.name, error: error.message });
    console.log(`   ❌ FAILED: ${error.message}`);
    results.total++;

    // Continue with next batch even if one fails
    console.log(`   ⚠️  Continuing to next batch...`);
  }
}

// Summary
console.log('\n' + '='.repeat(60));
console.log('\n📊 SUMMARY\n');
console.log(`Total Batches: ${results.total}`);
console.log(`✅ Passed: ${results.passed.length}`);
console.log(`❌ Failed: ${results.failed.length}`);

if (results.passed.length > 0) {
  console.log('\n✅ Passed Batches:');
  results.passed.forEach(name => console.log(`   - ${name}`));
}

if (results.failed.length > 0) {
  console.log('\n❌ Failed Batches:');
  results.failed.forEach(({ name, error }) => {
    console.log(`   - ${name}`);
    console.log(`     Error: ${error}`);
  });
  process.exit(1);
} else {
  console.log('\n🎉 All E2E test batches passed!');
  process.exit(0);
}

