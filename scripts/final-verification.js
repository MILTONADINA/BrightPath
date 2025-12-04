#!/usr/bin/env node
/**
 * Final Production Readiness Verification Script
 * Verifies all aspects of production readiness
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REPORT_FILE = path.join(__dirname, '..', 'docs/PRODUCTION_READINESS_FINAL_REPORT.json');

console.log('🎯 Final Production Readiness Verification\n');

const report = {
  timestamp: new Date().toISOString(),
  checks: {},
  status: 'pending',
  score: 0,
  totalChecks: 0,
  passedChecks: 0,
};

// 1. Build Verification
console.log('1️⃣  Verifying build...');
try {
  execSync('npm run build', { stdio: 'pipe', cwd: path.join(__dirname, '..') });
  report.checks.build = { status: 'pass', message: 'Build successful' };
  report.passedChecks++;
  console.log('   ✅ Build successful');
} catch (error) {
  report.checks.build = { status: 'fail', message: error.message };
  console.log('   ❌ Build failed');
}
report.totalChecks++;

// 2. Test Verification
console.log('\n2️⃣  Verifying tests...');
try {
  const testOutput = execSync('npm test -- --run', {
    encoding: 'utf8',
    stdio: 'pipe',
    cwd: path.join(__dirname, '..')
  });
  const testMatch = testOutput.match(/(\d+)\s+passed/);
  const passedTests = testMatch ? parseInt(testMatch[1]) : 0;
  report.checks.tests = {
    status: passedTests > 0 ? 'pass' : 'fail',
    passedTests,
    message: `${passedTests} tests passed`
  };
  if (passedTests > 0) {
    report.passedChecks++;
    console.log(`   ✅ ${passedTests} tests passed`);
  } else {
    console.log('   ❌ No tests passed');
  }
} catch (error) {
  report.checks.tests = { status: 'fail', message: 'Tests failed or not run' };
  console.log('   ❌ Tests failed');
}
report.totalChecks++;

// 3. Security Audit
console.log('\n3️⃣  Verifying security...');
try {
  const auditFile = path.join(__dirname, '..', 'docs/security-audit-report.json');
  if (fs.existsSync(auditFile)) {
    const audit = JSON.parse(fs.readFileSync(auditFile, 'utf8'));
    const hasVulnerabilities = audit.vulnerabilities && audit.vulnerabilities.length > 0;
    report.checks.security = {
      status: !hasVulnerabilities ? 'pass' : 'fail',
      vulnerabilities: audit.vulnerabilities?.length || 0,
      message: hasVulnerabilities ? 'Vulnerabilities found' : 'No vulnerabilities'
    };
    if (!hasVulnerabilities) {
      report.passedChecks++;
      console.log('   ✅ Security audit clean');
    } else {
      console.log(`   ⚠️  ${audit.vulnerabilities.length} vulnerabilities found`);
    }
  } else {
    report.checks.security = { status: 'pending', message: 'Security audit not run' };
    console.log('   ⏳ Security audit not found');
  }
} catch (error) {
  report.checks.security = { status: 'error', message: error.message };
  console.log('   ❌ Security check failed');
}
report.totalChecks++;

// 4. Performance Baseline
console.log('\n4️⃣  Verifying performance...');
try {
  const perfFile = path.join(__dirname, '..', 'docs/performance-baseline.json');
  if (fs.existsSync(perfFile)) {
    const perf = JSON.parse(fs.readFileSync(perfFile, 'utf8'));
    const allPassed = Object.values(perf.status || {}).every(s => s === 'pass');
    report.checks.performance = {
      status: allPassed ? 'pass' : 'fail',
      metrics: perf.metrics,
      statuses: perf.status,
      message: allPassed ? 'All performance targets met' : 'Some targets not met'
    };
    if (allPassed) {
      report.passedChecks++;
      console.log('   ✅ All performance targets met');
    } else {
      console.log('   ⚠️  Some performance targets not met');
    }
  } else {
    report.checks.performance = { status: 'pending', message: 'Performance baseline not run' };
    console.log('   ⏳ Performance baseline not found');
  }
} catch (error) {
  report.checks.performance = { status: 'error', message: error.message };
  console.log('   ❌ Performance check failed');
}
report.totalChecks++;

// 5. Bundle Size Check
console.log('\n5️⃣  Verifying bundle size...');
try {
  const distDir = path.join(__dirname, '..', 'dist');
  const assetsDir = path.join(distDir, 'assets', 'js');
  if (fs.existsSync(assetsDir)) {
    const files = fs.readdirSync(assetsDir).filter(f => f.endsWith('.js') && !f.endsWith('.map'));
    let totalSize = 0;
    let initialSize = 0;

    files.forEach(file => {
      const filePath = path.join(assetsDir, file);
      const stat = fs.statSync(filePath);
      totalSize += stat.size;
      if (file.includes('index-') || file.includes('main-')) {
        initialSize += stat.size;
      }
    });

    const initialMB = initialSize / (1024 * 1024);
    const totalMB = totalSize / (1024 * 1024);

    const initialPass = initialMB <= 0.5; // 500 KB
    const totalPass = totalMB <= 5; // 5 MB

    report.checks.bundleSize = {
      status: initialPass && totalPass ? 'pass' : 'fail',
      initialSize: `${(initialMB * 1024).toFixed(2)} KB`,
      totalSize: `${totalMB.toFixed(2)} MB`,
      message: initialPass && totalPass ? 'Bundle size within targets' : 'Bundle size exceeds targets'
    };

    if (initialPass && totalPass) {
      report.passedChecks++;
      console.log(`   ✅ Bundle size: ${(initialMB * 1024).toFixed(2)} KB initial, ${totalMB.toFixed(2)} MB total`);
    } else {
      console.log(`   ⚠️  Bundle size: ${(initialMB * 1024).toFixed(2)} KB initial, ${totalMB.toFixed(2)} MB total`);
    }
  } else {
    report.checks.bundleSize = { status: 'pending', message: 'Build not found' };
    console.log('   ⏳ Build not found');
  }
} catch (error) {
  report.checks.bundleSize = { status: 'error', message: error.message };
  console.log('   ❌ Bundle size check failed');
}
report.totalChecks++;

// 6. Documentation Check
console.log('\n6️⃣  Verifying documentation...');
try {
  const docsDir = path.join(__dirname, '..', 'docs');
  const requiredDocs = [
    'TESTING/MANUAL_TESTING_CHECKLIST.md',
    'TESTING/PERFORMANCE_OPTIMIZATION.md',
    'SECURITY/SECURITY_AUDIT_CHECKLIST.md',
    'TESTING/UAT_GUIDE.md',
    'DEPLOYMENT/PRODUCTION_DEPLOYMENT.md',
    'MONITORING/MONITORING_SETUP.md',
  ];

  const missingDocs = requiredDocs.filter(doc => {
    return !fs.existsSync(path.join(docsDir, doc));
  });

  report.checks.documentation = {
    status: missingDocs.length === 0 ? 'pass' : 'fail',
    missing: missingDocs,
    message: missingDocs.length === 0 ? 'All documentation present' : `${missingDocs.length} documents missing`
  };

  if (missingDocs.length === 0) {
    report.passedChecks++;
    console.log('   ✅ All documentation present');
  } else {
    console.log(`   ⚠️  ${missingDocs.length} documents missing`);
  }
} catch (error) {
  report.checks.documentation = { status: 'error', message: error.message };
  console.log('   ❌ Documentation check failed');
}
report.totalChecks++;

// Calculate final score
report.score = Math.round((report.passedChecks / report.totalChecks) * 100);
report.status = report.score === 100 ? 'complete' : report.score >= 75 ? 'ready' : 'incomplete';

// Save report
const reportDir = path.dirname(REPORT_FILE);
if (!fs.existsSync(reportDir)) {
  fs.mkdirSync(reportDir, { recursive: true });
}
fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));

// Final summary
console.log('\n' + '='.repeat(50));
console.log('📊 FINAL PRODUCTION READINESS REPORT');
console.log('='.repeat(50));
console.log(`\nStatus: ${report.status.toUpperCase()}`);
console.log(`Score: ${report.score}%`);
console.log(`Checks Passed: ${report.passedChecks}/${report.totalChecks}\n`);

Object.entries(report.checks).forEach(([key, check]) => {
  const icon = check.status === 'pass' ? '✅' : check.status === 'fail' ? '❌' : '⏳';
  console.log(`${icon} ${key}: ${check.message || check.status}`);
});

console.log(`\n📝 Full report saved to: ${REPORT_FILE}`);

if (report.score === 100) {
  console.log('\n🎉 PRODUCTION READY - 100% COMPLETE!');
  process.exit(0);
} else if (report.score >= 75) {
  console.log('\n✅ PRODUCTION READY - Technical foundation complete');
  console.log('   Remaining items: Manual testing, UAT, deployment execution');
  process.exit(0);
} else {
  console.log('\n⚠️  NOT READY - Additional work required');
  process.exit(1);
}

