#!/usr/bin/env node
/**
 * Script to verify all baseline screenshots exist for visual regression tests
 * Run with: node verify-baselines.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SNAPSHOTS_DIR = path.join(__dirname, 'e2e', 'visual-regression.spec.ts-snapshots');

const projects = [
  'chromium',
  'firefox',
  'webkit',
  'Mobile Chrome - Pixel 5',
  'Mobile Chrome - Small',
  'Mobile Safari - iPhone 14',
  'Tablet Chrome - iPad',
  'Tablet Safari - iPad Mini'
];

// Map project names to their snapshot suffix format
const projectSuffixes = {
  'chromium': 'chromium-win32',
  'firefox': 'firefox-win32',
  'webkit': 'webkit-win32',
  'Mobile Chrome - Pixel 5': 'Mobile-Chrome---Pixel-5-win32',
  'Mobile Chrome - Small': 'Mobile-Chrome---Small-win32',
  'Mobile Safari - iPhone 14': 'Mobile-Safari---iPhone-14-win32',
  'Tablet Chrome - iPad': 'Tablet-Chrome---iPad-win32',
  'Tablet Safari - iPad Mini': 'Tablet-Safari---iPad-Mini-win32'
};

const testBaselines = [
  { name: 'Landing page', file: 'landing-page.png' },
  { name: 'Auth page', file: 'auth-page.png' },
  { name: 'Dashboard page', file: 'dashboard-page.png' },
  { name: 'Button normal', file: 'button-normal.png' },
  { name: 'Button hover', file: 'button-hover.png' },
  { name: 'Button focus', file: 'button-focus.png' },
  { name: 'Mobile viewport', file: 'landing-mobile.png' },
  { name: 'Tablet viewport', file: 'landing-tablet.png' },
  { name: 'Dark mode', file: 'landing-dark-mode.png' },
  { name: 'Form empty', file: 'form-empty.png' },
  { name: 'Form filled', file: 'form-filled.png' },
  { name: 'Form error', file: 'form-error.png' },
  { name: 'Focus indicator', file: 'focus-indicator.png' },
  { name: 'Card component', file: 'card-component.png' },
  { name: 'Loading spinner', file: 'loading-spinner.png' },
  { name: 'Alert success', file: 'alert-success.png' },
  { name: 'Alert error', file: 'alert-error.png' },
];

const responsiveBaselines = [
  { name: 'mobile-small', file: 'landing-mobile-small.png' },
  { name: 'mobile-medium', file: 'landing-mobile-medium.png' },
  { name: 'mobile-large', file: 'landing-mobile-large.png' },
  { name: 'tablet', file: 'landing-tablet.png' },
  { name: 'desktop', file: 'landing-desktop.png' },
  { name: 'desktop-large', file: 'landing-desktop-large.png' },
];

function getSnapshotFileName(baseFile, project) {
  const suffix = projectSuffixes[project];
  if (!suffix) return null;

  // Remove .png extension, add suffix, add .png back
  const baseName = baseFile.replace('.png', '');
  return `${baseName}-${suffix}.png`;
}

function checkBaselineExists(fileName) {
  const filePath = path.join(SNAPSHOTS_DIR, fileName);
  return fs.existsSync(filePath);
}

function getAllSnapshotFiles() {
  if (!fs.existsSync(SNAPSHOTS_DIR)) {
    return [];
  }
  return fs.readdirSync(SNAPSHOTS_DIR).filter(f => f.endsWith('.png'));
}

console.log('🔍 Verifying baseline screenshots for visual regression tests...\n');
console.log(`Snapshot directory: ${SNAPSHOTS_DIR}\n`);

// Get all existing snapshots
const existingFiles = getAllSnapshotFiles();
console.log(`Found ${existingFiles.length} existing snapshot files\n`);

// Check each baseline
const missing = [];
const present = [];
let totalExpected = 0;
let totalPresent = 0;
let totalMissing = 0;

console.log('=== Checking Test Baselines ===\n');

for (const test of testBaselines) {
  for (const project of projects) {
    const fileName = getSnapshotFileName(test.file, project);
    if (!fileName) continue;

    totalExpected++;
    if (checkBaselineExists(fileName)) {
      present.push({ test: test.name, project, file: fileName });
      totalPresent++;
    } else {
      missing.push({ test: test.name, project, file: fileName });
      totalMissing++;
    }
  }
}

console.log('=== Checking Responsive Design Baselines ===\n');

for (const responsive of responsiveBaselines) {
  for (const project of projects) {
    const fileName = getSnapshotFileName(responsive.file, project);
    if (!fileName) continue;

    totalExpected++;
    if (checkBaselineExists(fileName)) {
      present.push({ test: `Responsive: ${responsive.name}`, project, file: fileName });
      totalPresent++;
    } else {
      missing.push({ test: `Responsive: ${responsive.name}`, project, file: fileName });
      totalMissing++;
    }
  }
}

// Print summary
console.log('\n' + '='.repeat(60));
console.log('📊 SUMMARY');
console.log('='.repeat(60));
console.log(`Total expected baselines: ${totalExpected}`);
console.log(`✅ Present: ${totalPresent} (${((totalPresent / totalExpected) * 100).toFixed(1)}%)`);
console.log(`❌ Missing: ${totalMissing} (${((totalMissing / totalExpected) * 100).toFixed(1)}%)`);
console.log('='.repeat(60) + '\n');

// Print missing baselines grouped by test
if (missing.length > 0) {
  console.log('❌ MISSING BASELINES:\n');

  const groupedByTest = {};
  for (const item of missing) {
    if (!groupedByTest[item.test]) {
      groupedByTest[item.test] = [];
    }
    groupedByTest[item.test].push(item.project);
  }

  for (const [test, projects] of Object.entries(groupedByTest)) {
    console.log(`  ${test}:`);
    for (const project of projects) {
      const fileName = getSnapshotFileName(
        testBaselines.find(t => t.name === test)?.file ||
        responsiveBaselines.find(r => `Responsive: ${r.name}` === test)?.file ||
        'unknown.png',
        project
      );
      console.log(`    - ${project} (${fileName})`);
    }
    console.log('');
  }

  console.log('\n💡 To generate missing baselines, run:');
  console.log('   npx playwright test e2e/visual-regression.spec.ts --update-snapshots\n');
} else {
  console.log('✅ All baseline screenshots are present!\n');
}

// Generate command to create missing baselines
if (missing.length > 0) {
  const uniqueTests = [...new Set(missing.map(m => {
    const test = testBaselines.find(t => t.name === m.test);
    const responsive = responsiveBaselines.find(r => `Responsive: ${r.name}` === m.test);
    return test || responsive;
  }))].filter(Boolean);

  console.log('📝 Recommended commands to generate missing baselines:\n');

  // Group by project
  const missingByProject = {};
  for (const item of missing) {
    if (!missingByProject[item.project]) {
      missingByProject[item.project] = [];
    }
    missingByProject[item.project].push(item);
  }

  for (const [project, items] of Object.entries(missingByProject)) {
    const projectArg = project.includes(' ') ? `"${project}"` : project;
    console.log(`  # Generate baselines for ${project}:`);
    console.log(`  npx playwright test e2e/visual-regression.spec.ts --update-snapshots --project=${projectArg}`);
  }

  console.log('\n  # Or generate all at once:');
  console.log('  npx playwright test e2e/visual-regression.spec.ts --update-snapshots\n');
}

// Exit with error code if baselines are missing
process.exit(totalMissing > 0 ? 1 : 0);

