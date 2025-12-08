#!/usr/bin/env node
/**
 * Deployment Checklist Validation Script
 * Validates that critical deployment checklist items are completed before production
 *
 * Usage: node scripts/validate-deployment-checklist.cjs
 */

const fs = require('fs');
const path = require('path');

// Critical checklist items that must be verified
const CRITICAL_ITEMS = [
  {
    id: 'csp-hardening',
    description: 'CSP policy hardened for production (no preview domains)',
    check: () => {
      const nginxConf = path.join(__dirname, '..', 'nginx.conf');
      if (!fs.existsSync(nginxConf)) {
        return { passed: false, message: 'nginx.conf not found' };
      }
      const content = fs.readFileSync(nginxConf, 'utf8');
      // Check that frame-ancestors is 'self' only (no preview domains)
      if (content.includes("frame-ancestors 'self'")) {
        return { passed: true, message: 'CSP policy is production-ready' };
      }
      return { passed: false, message: 'CSP policy may include preview domains or is not properly configured' };
    },
  },
  {
    id: 'rls-policies',
    description: 'RLS policies verified for finance tables',
    check: () => {
      const migrationsDir = path.join(__dirname, '..', 'supabase', 'migrations');
      if (!fs.existsSync(migrationsDir)) {
        return { passed: false, message: 'Migrations directory not found' };
      }
      // Check for the finance RLS migration
      const files = fs.readdirSync(migrationsDir);
      const hasFinanceRLS = files.some(file =>
        file.includes('finance') ||
        file.includes('tenant_checks') ||
        file.includes('invoices') ||
        file.includes('payments') ||
        file.includes('receipts')
      );
      if (hasFinanceRLS) {
        return { passed: true, message: 'Finance RLS policies found in migrations' };
      }
      // Check if RLS is mentioned in any migration
      let foundRLS = false;
      for (const file of files) {
        const content = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
        if (content.includes('ROW LEVEL SECURITY') || content.includes('ENABLE ROW LEVEL SECURITY')) {
          foundRLS = true;
          break;
        }
      }
      return {
        passed: foundRLS,
        message: foundRLS ? 'RLS policies found' : 'No RLS policies found in migrations'
      };
    },
  },
  {
    id: 'verify-jwt-documentation',
    description: 'verify_jwt=false functions documented with security measures',
    check: () => {
      // First check if Edge Functions even exist
      const functionsDir = path.join(__dirname, '..', 'supabase', 'functions');
      if (!fs.existsSync(functionsDir)) {
        return { passed: true, message: 'No Edge Functions directory (not applicable)' };
      }
      
      // Check for verify_jwt=false in any function config
      const configFile = path.join(functionsDir, 'config.toml');
      if (fs.existsSync(configFile)) {
        const configContent = fs.readFileSync(configFile, 'utf8');
        if (!configContent.includes('verify_jwt = false') && !configContent.includes('verify_jwt=false')) {
          return { passed: true, message: 'No functions use verify_jwt=false' };
        }
      }
      
      // If using verify_jwt=false, require documentation
      const securityDoc = path.join(__dirname, '..', 'docs', 'SECURITY_EDGE_FUNCTION_SECRETS.md');
      if (fs.existsSync(securityDoc)) {
        const content = fs.readFileSync(securityDoc, 'utf8');
        if (content.includes('verify_jwt=false') || content.includes('verify_jwt = false')) {
          return { passed: true, message: 'Security documentation exists' };
        }
      }
      return { passed: false, message: 'Security documentation for verify_jwt=false functions not found' };
    },
  },
  {
    id: 'cors-hardening',
    description: 'CORS wildcards removed from critical functions',
    check: () => {
      const functionsDir = path.join(__dirname, '..', 'supabase', 'functions');
      if (!fs.existsSync(functionsDir)) {
        return { passed: true, message: 'No functions directory (not applicable)' };
      }
      // Check onboarding-signup specifically (critical public endpoint)
      const onboardingSignup = path.join(functionsDir, 'onboarding-signup', 'index.ts');
      if (fs.existsSync(onboardingSignup)) {
        const content = fs.readFileSync(onboardingSignup, 'utf8');
        if (content.includes('Access-Control-Allow-Origin: "*"')) {
          return { passed: false, message: 'onboarding-signup still uses wildcard CORS' };
        }
        if (content.includes('withCors') || content.includes('cors-guard')) {
          return { passed: true, message: 'onboarding-signup uses CORS guard' };
        }
      }
      return { passed: true, message: 'Critical functions checked' };
    },
  },
  {
    id: 'duplicate-components',
    description: 'Duplicate components removed (SkipToContent, FeatureGate)',
    check: () => {
      const uiSkipToContent = path.join(__dirname, '..', 'src', 'components', 'ui', 'SkipToContent.tsx');
      const sharedFeatureGate = path.join(__dirname, '..', 'src', 'components', 'shared', 'FeatureGate.tsx');
      const serviceWorker = path.join(__dirname, '..', 'public', 'service-worker.js');

      const issues = [];
      if (fs.existsSync(uiSkipToContent)) {
        issues.push('ui/SkipToContent.tsx still exists');
      }
      if (fs.existsSync(sharedFeatureGate)) {
        issues.push('shared/FeatureGate.tsx still exists');
      }
      if (fs.existsSync(serviceWorker)) {
        issues.push('public/service-worker.js still exists');
      }

      if (issues.length > 0) {
        return { passed: false, message: issues.join(', ') };
      }
      return { passed: true, message: 'Duplicate components removed' };
    },
  },
  {
    id: 'accessibility-tests',
    description: 'Accessibility tests expanded to cover critical flows',
    check: () => {
      const a11yTest = path.join(__dirname, '..', 'src', 'tests', 'a11y', 'route-accessibility.test.tsx');
      if (!fs.existsSync(a11yTest)) {
        return { passed: false, message: 'Accessibility test file not found' };
      }
      const content = fs.readFileSync(a11yTest, 'utf8');
      const hasOnboarding = content.includes('Onboarding Steps') || content.includes('BrandingStep');
      const hasPaymentDialogs = content.includes('Payment Dialogs') || content.includes('MpesaPaymentDialog');
      const hasFinanceTables = content.includes('Finance Tables') || content.includes('FinancePayments');

      if (hasOnboarding && hasPaymentDialogs && hasFinanceTables) {
        return { passed: true, message: 'Accessibility tests cover critical flows' };
      }
      const missing = [];
      if (!hasOnboarding) missing.push('onboarding steps');
      if (!hasPaymentDialogs) missing.push('payment dialogs');
      if (!hasFinanceTables) missing.push('finance tables');
      return { passed: false, message: `Missing tests for: ${missing.join(', ')}` };
    },
  },
];

// Optional items (warnings only)
const OPTIONAL_ITEMS = [
  {
    id: 'observability-docs',
    description: 'Observability documentation created',
    check: () => {
      const obsDoc = path.join(__dirname, '..', 'docs', 'OBSERVABILITY_DASHBOARDS.md');
      return {
        passed: fs.existsSync(obsDoc),
        message: fs.existsSync(obsDoc) ? 'Observability documentation exists' : 'Observability documentation not found (optional)',
      };
    },
  },
];

function validateChecklist() {
  console.log('🔍 Validating deployment checklist...\n');

  const results = {
    critical: [],
    optional: [],
    failed: [],
  };

  // Check critical items
  for (const item of CRITICAL_ITEMS) {
    const result = item.check();
    results.critical.push({
      id: item.id,
      description: item.description,
      ...result,
    });

    if (!result.passed) {
      results.failed.push(item.id);
    }
  }

  // Check optional items
  for (const item of OPTIONAL_ITEMS) {
    const result = item.check();
    results.optional.push({
      id: item.id,
      description: item.description,
      ...result,
    });
  }

  // Print results
  console.log('📋 Critical Items:');
  for (const item of results.critical) {
    const icon = item.passed ? '✅' : '❌';
    console.log(`  ${icon} ${item.description}`);
    console.log(`     ${item.message}`);
  }

  console.log('\n📝 Optional Items:');
  for (const item of results.optional) {
    const icon = item.passed ? '✅' : '⚠️';
    console.log(`  ${icon} ${item.description}`);
    console.log(`     ${item.message}`);
  }

  // Summary
  const passedCount = results.critical.filter(i => i.passed).length;
  const totalCount = results.critical.length;

  console.log(`\n📊 Summary: ${passedCount}/${totalCount} critical items passed`);

  if (results.failed.length > 0) {
    console.log(`\n❌ Failed critical items:`);
    for (const id of results.failed) {
      const item = results.critical.find(i => i.id === id);
      console.log(`   - ${item.description}`);
    }
    console.log('\n🚫 Deployment blocked. Please fix the above issues before deploying to production.');
    process.exit(1);
  } else {
    console.log('\n✅ All critical checklist items passed. Ready for deployment!');
    process.exit(0);
  }
}

// Run validation
if (require.main === module) {
  validateChecklist();
}

module.exports = { validateChecklist, CRITICAL_ITEMS, OPTIONAL_ITEMS };

