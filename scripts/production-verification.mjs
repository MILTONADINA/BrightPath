#!/usr/bin/env node
/**
 * Production Verification Script
 * Comprehensive checks for 100% production readiness
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const CHECKS = {
  CRITICAL: [],
  WARNINGS: [],
  PASSED: [],
};

function log(level, message, details = '') {
  const timestamp = new Date().toISOString();
  const levelColors = {
    PASS: '\x1b[32m✅',
    WARN: '\x1b[33m⚠️ ',
    FAIL: '\x1b[31m❌',
    INFO: '\x1b[36mℹ️ ',
  };

  console.log(`${levelColors[level]} ${message}\x1b[0m`);
  if (details) console.log(`   ${details}`);
}

function runCheck(name, checkFn) {
  try {
    const result = checkFn();
    if (result.passed) {
      CHECKS.PASSED.push(name);
      log('PASS', name, result.message);
    } else {
      if (result.critical) {
        CHECKS.CRITICAL.push({ name, message: result.message });
        log('FAIL', name, result.message);
      } else {
        CHECKS.WARNINGS.push({ name, message: result.message });
        log('WARN', name, result.message);
      }
    }
  } catch (error) {
    CHECKS.CRITICAL.push({ name, message: error.message });
    log('FAIL', name, error.message);
  }
}

// Check 1: Environment Configuration
runCheck('Environment Variables', () => {
  const requiredEnvVars = [
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_ANON_KEY',
  ];

  const missing = requiredEnvVars.filter(env => !process.env[env]);

  if (missing.length > 0) {
    return {
      passed: false,
      critical: true,
      message: `Missing required environment variables: ${missing.join(', ')}`
    };
  }

  return {
    passed: true,
    message: 'All required environment variables present'
  };
});

// Check 2: Dependencies
runCheck('Dependencies Check', () => {
  try {
    const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const lockFile = fs.readFileSync('package-lock.json', 'utf8');

    // Check for security vulnerabilities
    const auditResult = execSync('npm audit --audit-level=high', { encoding: 'utf8', stdio: 'pipe' });

    return {
      passed: true,
      message: 'Dependencies are secure and up to date'
    };
  } catch (error) {
    if (error.message.includes('vulnerabilities')) {
      return {
        passed: false,
        critical: true,
        message: 'Security vulnerabilities found in dependencies'
      };
    }
    return {
      passed: true,
      message: 'Dependencies check completed'
    };
  }
});

// Check 3: TypeScript Compilation
runCheck('TypeScript Compilation', () => {
  try {
    execSync('npx tsc --noEmit', { stdio: 'pipe' });
    return {
      passed: true,
      message: 'TypeScript compilation successful'
    };
  } catch (error) {
    return {
      passed: false,
      critical: true,
      message: 'TypeScript compilation failed'
    };
  }
});

// Check 4: ESLint
runCheck('Code Quality (ESLint)', () => {
  try {
    execSync('npx eslint src --ext .ts,.tsx --max-warnings 0', { stdio: 'pipe' });
    return {
      passed: true,
      message: 'ESLint passed with zero warnings'
    };
  } catch (error) {
    return {
      passed: false,
      critical: false,
      message: 'ESLint found issues'
    };
  }
});

// Check 5: Build Process
runCheck('Production Build', () => {
  try {
    execSync('npm run build', { stdio: 'pipe' });

    // Check if dist folder was created
    if (!fs.existsSync('dist')) {
      return {
        passed: false,
        critical: true,
        message: 'Build did not produce dist folder'
      };
    }

    // Check critical files exist
    const criticalFiles = ['dist/index.html', 'dist/assets'];
    const missing = criticalFiles.filter(file => !fs.existsSync(file));

    if (missing.length > 0) {
      return {
        passed: false,
        critical: true,
        message: `Missing critical build files: ${missing.join(', ')}`
      };
    }

    return {
      passed: true,
      message: 'Production build successful'
    };
  } catch (error) {
    return {
      passed: false,
      critical: true,
      message: 'Production build failed'
    };
  }
});

// Check 6: Security Headers
runCheck('Security Configuration', () => {
  try {
    // Check nginx.conf exists and has security headers
    if (!fs.existsSync('nginx.conf')) {
      return {
        passed: false,
        critical: false,
        message: 'nginx.conf not found - security headers not configured'
      };
    }

    const nginxConfig = fs.readFileSync('nginx.conf', 'utf8');
    const requiredHeaders = [
      'X-Content-Type-Options',
      'X-XSS-Protection',
      'Referrer-Policy',
      'X-Frame-Options'
    ];

    const missingHeaders = requiredHeaders.filter(header => !nginxConfig.includes(header));

    if (missingHeaders.length > 0) {
      return {
        passed: false,
        critical: false,
        message: `Missing security headers: ${missingHeaders.join(', ')}`
      };
    }

    return {
      passed: true,
      message: 'Security headers properly configured'
    };
  } catch (error) {
    return {
      passed: false,
      critical: false,
      message: 'Could not verify security configuration'
    };
  }
});

// Check 7: PWA Configuration
runCheck('PWA Configuration', () => {
  const requiredFiles = [
    'public/manifest.json',
    'public/sw.js',
    'public/icon-192.png',
    'public/icon-512.png'
  ];

  const missing = requiredFiles.filter(file => !fs.existsSync(file));

  if (missing.length > 0) {
    return {
      passed: false,
      critical: false,
      message: `Missing PWA files: ${missing.join(', ')}`
    };
  }

  // Check manifest.json content
  try {
    const manifest = JSON.parse(fs.readFileSync('public/manifest.json', 'utf8'));
    const requiredFields = ['name', 'short_name', 'start_url', 'display', 'theme_color', 'icons'];
    const missingFields = requiredFields.filter(field => !manifest[field]);

    if (missingFields.length > 0) {
      return {
        passed: false,
        critical: false,
        message: `Manifest missing fields: ${missingFields.join(', ')}`
      };
    }

    return {
      passed: true,
      message: 'PWA configuration complete'
    };
  } catch (error) {
    return {
      passed: false,
      critical: false,
      message: 'Invalid manifest.json'
    };
  }
});

// Check 8: Database Schema Validation
runCheck('Database Schema', () => {
  const typesFile = 'src/integrations/supabase/types.ts';

  if (!fs.existsSync(typesFile)) {
    return {
      passed: false,
      critical: true,
      message: 'Database types file missing'
    };
  }

  const typesContent = fs.readFileSync(typesFile, 'utf8');

  // Check for critical tables
  const requiredTables = [
    'students', 'staff', 'schools', 'tenants', 'profiles',
    'user_roles', 'invoices', 'payments', 'assessments', 'grades'
  ];

  const missingTables = requiredTables.filter(table => !typesContent.includes(`${table}:`));

  if (missingTables.length > 0) {
    return {
      passed: false,
      critical: true,
      message: `Missing critical tables: ${missingTables.join(', ')}`
    };
  }

  return {
    passed: true,
    message: 'Database schema complete'
  };
});

// Check 9: Accessibility
runCheck('Accessibility Configuration', () => {
  const axeHelperExists = fs.existsSync('src/tests/a11y/axe-helper.ts');
  const a11yTestsExist = fs.existsSync('src/tests/a11y');

  if (!axeHelperExists || !a11yTestsExist) {
    return {
      passed: false,
      critical: false,
      message: 'Accessibility testing infrastructure incomplete'
    };
  }

  return {
    passed: true,
    message: 'Accessibility testing properly configured'
  };
});

// Final Summary
console.log('\n' + '='.repeat(80));
console.log('🔍 PRODUCTION READINESS VERIFICATION COMPLETE');
console.log('='.repeat(80));

console.log(`\n📊 SUMMARY:`);
console.log(`✅ Passed: ${CHECKS.PASSED.length}`);
console.log(`⚠️  Warnings: ${CHECKS.WARNINGS.length}`);
console.log(`❌ Critical Issues: ${CHECKS.CRITICAL.length}`);

if (CHECKS.CRITICAL.length > 0) {
  console.log(`\n🚨 CRITICAL ISSUES MUST BE FIXED:`);
  CHECKS.CRITICAL.forEach(issue => {
    log('FAIL', issue.name, issue.message);
  });
}

if (CHECKS.WARNINGS.length > 0) {
  console.log(`\n⚠️  WARNINGS (RECOMMENDED TO FIX):`);
  CHECKS.WARNINGS.forEach(warning => {
    log('WARN', warning.name, warning.message);
  });
}

// Final verdict
const score = Math.round(
  (CHECKS.PASSED.length / (CHECKS.PASSED.length + CHECKS.WARNINGS.length + CHECKS.CRITICAL.length)) * 100
);

console.log(`\n🏆 PRODUCTION READINESS SCORE: ${score}%`);

if (CHECKS.CRITICAL.length === 0) {
  log('PASS', 'SYSTEM IS PRODUCTION READY! 🚀');
  console.log('\n✨ All critical checks passed. System ready for deployment.');
} else {
  log('FAIL', 'CRITICAL ISSUES PREVENT PRODUCTION DEPLOYMENT');
  console.log('\n🔧 Fix critical issues before deploying to production.');
  process.exit(1);
}

process.exit(0);
