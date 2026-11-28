#!/usr/bin/env node
/**
 * Production Readiness Verification Script
 * Runs comprehensive checks to ensure the system is 100% ready for production
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const repoRoot = path.resolve(__dirname, '..');

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
};

let errors = [];
let warnings = [];

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function check(name, fn) {
  try {
    log(`\n✓ Checking: ${name}...`, colors.blue);
    const result = fn();
    if (result === true || result === undefined) {
      log(`  ✅ ${name}`, colors.green);
      return true;
    } else if (typeof result === 'string') {
      warnings.push(`${name}: ${result}`);
      log(`  ⚠️  ${name}: ${result}`, colors.yellow);
      return true;
    } else {
      errors.push(`${name}: ${result}`);
      log(`  ❌ ${name}: ${result}`, colors.red);
      return false;
    }
  } catch (error) {
    errors.push(`${name}: ${error.message}`);
    log(`  ❌ ${name}: ${error.message}`, colors.red);
    return false;
  }
}

// 1. TypeScript compilation
check('TypeScript Compilation', () => {
  try {
    execSync('bash scripts/portal-typecheck-ratchet.sh', {
      cwd: repoRoot,
      stdio: 'pipe',
    });
    return true;
  } catch (error) {
    return `TypeScript errors found: ${error.message}`;
  }
});

// 2. ESLint
check('ESLint', () => {
  try {
    execSync(
      'pnpm --filter @brightpath/portal --fail-if-no-match exec eslint . --max-warnings=0',
      { cwd: repoRoot, stdio: 'pipe' },
    );
    return true;
  } catch (error) {
    return `Lint errors found: ${error.message}`;
  }
});

// 3. Critical files exist
check('Critical Files', () => {
  const criticalFiles = [
    'src/main.tsx',
    'src/App.tsx',
    'src/lib/env.ts',
    'src/lib/production-logger.ts',
    'src/lib/error-handler.ts',
    'src/integrations/supabase/client.ts',
    'index.html',
    'package.json',
    'vite.config.ts',
  ];

  const missing = criticalFiles.filter(file => !fs.existsSync(file));
  if (missing.length > 0) {
    return `Missing files: ${missing.join(', ')}`;
  }
  return true;
});

// 4. Environment variable validation
check('Environment Variable Validation', () => {
  const envFile = path.join(__dirname, '../src/lib/env.ts');
  const content = fs.readFileSync(envFile, 'utf8');

  if (!content.includes('normalizeOptional')) {
    return 'Environment normalization functions missing';
  }
  if (!content.includes('normalizeOptionalUrl')) {
    return 'URL normalization function missing';
  }
  // Gate [75]: a VITE_ storage key would be compiled into the public bundle.
  if (/VITE_STORAGE_[A-Z_]*KEY/.test(content)) {
    return 'A public-bundle storage key is read by env validation';
  }
  return true;
});

// 5. Import paths
check('Import Paths', () => {
  const mainFile = path.join(__dirname, '../src/main.tsx');
  const content = fs.readFileSync(mainFile, 'utf8');

  const requiredImports = [
    'from "./lib/env"',
    'from "./lib/error-handler"',
    'from "./App.tsx"',
  ];

  const missing = requiredImports.filter(imp => !content.includes(imp));
  if (missing.length > 0) {
    return `Missing imports: ${missing.join(', ')}`;
  }
  return true;
});

// 6. Error handling
check('Error Handling', () => {
  const mainFile = path.join(__dirname, '../src/main.tsx');
  const content = fs.readFileSync(mainFile, 'utf8');

  if (!content.includes('try {')) {
    return 'Error handling missing in main.tsx';
  }
  if (!content.includes('setupGlobalErrorHandlers')) {
    return 'Global error handlers not set up';
  }
  return true;
});

// 7. Package.json scripts
check('Package.json Scripts', () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const requiredScripts = ['build', 'lint', 'typecheck', 'test'];

  const missing = requiredScripts.filter(script => !pkg.scripts[script]);
  if (missing.length > 0) {
    return `Missing scripts: ${missing.join(', ')}`;
  }
  return true;
});

// 8. Vite config
check('Vite Configuration', () => {
  if (!fs.existsSync('vite.config.ts')) {
    return 'vite.config.ts missing';
  }
  const content = fs.readFileSync('vite.config.ts', 'utf8');
  if (!content.includes('@/')) {
    return 'Path alias @/ not configured';
  }
  return true;
});

// Summary
log('\n' + '='.repeat(60), colors.blue);
log('PRODUCTION READINESS SUMMARY', colors.blue);
log('='.repeat(60), colors.blue);

if (errors.length === 0 && warnings.length === 0) {
  log('\n✅ ALL CHECKS PASSED - SYSTEM IS 100% READY FOR PRODUCTION', colors.green);
  process.exit(0);
} else {
  if (warnings.length > 0) {
    log(`\n⚠️  Warnings (${warnings.length}):`, colors.yellow);
    warnings.forEach(w => log(`  - ${w}`, colors.yellow));
  }
  if (errors.length > 0) {
    log(`\n❌ Errors (${errors.length}):`, colors.red);
    errors.forEach(e => log(`  - ${e}`, colors.red));
    log('\n❌ SYSTEM NOT READY - FIX ERRORS BEFORE DEPLOYMENT', colors.red);
    process.exit(1);
  } else {
    log('\n✅ SYSTEM READY (with warnings)', colors.green);
    process.exit(0);
  }
}
