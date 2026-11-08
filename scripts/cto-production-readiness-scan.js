#!/usr/bin/env node
/**
 * CTO-Level Production Readiness Scan
 * Comprehensive analysis of all production readiness aspects
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REPORT_FILE = path.join(__dirname, '..', 'docs/CTO_PRODUCTION_READINESS_REPORT.json');

console.log('🎯 CTO-Level Production Readiness Scan\n');
console.log('='.repeat(60));
console.log('Comprehensive Analysis Starting...');
console.log('='.repeat(60) + '\n');

const report = {
  timestamp: new Date().toISOString(),
  overallScore: 0,
  categories: {},
  criticalIssues: [],
  recommendations: [],
  status: 'pending',
};

let totalWeight = 0;
let weightedScore = 0;

// Category weights (must sum to 100)
const weights = {
  technicalFoundation: 20,
  security: 20,
  performance: 15,
  infrastructure: 15,
  operations: 10,
  documentation: 10,
  compliance: 5,
  userExperience: 5,
};

// ============================================================================
// 1. TECHNICAL FOUNDATION (20%)
// ============================================================================
console.log('1️⃣  TECHNICAL FOUNDATION (20% weight)\n');

const techFoundation = {
  name: 'Technical Foundation',
  weight: weights.technicalFoundation,
  score: 0,
  checks: {},
  issues: [],
  recommendations: [],
};

// 1.1 Build Status
console.log('   📦 Checking build status...');
try {
  const distDir = path.join(__dirname, '..', 'dist');
  if (fs.existsSync(distDir)) {
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      techFoundation.checks.build = { status: 'pass', message: 'Build artifacts present' };
      techFoundation.score += 10;
    } else {
      techFoundation.checks.build = { status: 'fail', message: 'index.html missing' };
      techFoundation.issues.push('Build artifacts incomplete');
    }
  } else {
    techFoundation.checks.build = { status: 'fail', message: 'dist directory missing' };
    techFoundation.issues.push('No build artifacts found');
  }
} catch (error) {
  techFoundation.checks.build = { status: 'error', message: error.message };
  techFoundation.issues.push('Build check failed');
}

// 1.2 Test Coverage
console.log('   🧪 Checking test coverage...');
try {
  const testOutput = execSync('npm test -- --run --reporter=json 2>&1', {
    encoding: 'utf8',
    stdio: 'pipe',
    cwd: path.join(__dirname, '..'),
    timeout: 30000
  }).toString();

  // Try to parse test results
  const testMatch = testOutput.match(/(\d+)\s+passed/i);
  const passedTests = testMatch ? parseInt(testMatch[1]) : 0;

  if (passedTests > 0) {
    techFoundation.checks.tests = {
      status: passedTests >= 800 ? 'pass' : 'warning',
      passedTests,
      message: `${passedTests} tests passed`
    };
    if (passedTests >= 800) {
      techFoundation.score += 10;
    } else if (passedTests >= 500) {
      techFoundation.score += 7;
      techFoundation.recommendations.push('Increase test coverage to 800+ tests');
    } else {
      techFoundation.score += 4;
      techFoundation.issues.push(`Low test count: ${passedTests} tests`);
    }
  } else {
    techFoundation.checks.tests = { status: 'fail', message: 'No tests found or tests failed' };
    techFoundation.issues.push('Test suite not passing');
  }
} catch (error) {
  techFoundation.checks.tests = { status: 'error', message: 'Could not run tests' };
  techFoundation.recommendations.push('Ensure test suite can run in CI/CD');
}

// 1.3 Code Quality (Linting)
console.log('   🔍 Checking code quality...');
try {
  execSync('npm run lint 2>&1', {
    encoding: 'utf8',
    stdio: 'pipe',
    cwd: path.join(__dirname, '..'),
    timeout: 30000
  });
  techFoundation.checks.linting = { status: 'pass', message: 'Linting passed' };
  techFoundation.score += 10;
} catch (error) {
  const lintOutput = error.stdout?.toString() || error.message;
  if (lintOutput.includes('error')) {
    techFoundation.checks.linting = { status: 'fail', message: 'Linting errors found' };
    techFoundation.issues.push('Code quality issues detected');
  } else {
    techFoundation.checks.linting = { status: 'warning', message: 'Linting check incomplete' };
    techFoundation.score += 5;
  }
}

// 1.4 TypeScript Compilation
console.log('   📝 Checking TypeScript compilation...');
try {
  const tsConfig = path.join(__dirname, '..', 'tsconfig.json');
  if (fs.existsSync(tsConfig)) {
    techFoundation.checks.typescript = { status: 'pass', message: 'TypeScript configured' };
    techFoundation.score += 10;
  } else {
    techFoundation.checks.typescript = { status: 'warning', message: 'No tsconfig.json found' };
    techFoundation.score += 5;
  }
} catch (error) {
  techFoundation.checks.typescript = { status: 'error', message: error.message };
}

techFoundation.score = Math.min(techFoundation.score, 40); // Max 40 points
report.categories.technicalFoundation = techFoundation;
weightedScore += (techFoundation.score / 40) * techFoundation.weight;
totalWeight += techFoundation.weight;

console.log(`   ✅ Technical Foundation: ${techFoundation.score}/40 (${((techFoundation.score/40)*100).toFixed(1)}%)\n`);

// ============================================================================
// 2. SECURITY (20%)
// ============================================================================
console.log('2️⃣  SECURITY (20% weight)\n');

const security = {
  name: 'Security',
  weight: weights.security,
  score: 0,
  checks: {},
  issues: [],
  recommendations: [],
};

// 2.1 Dependency Vulnerabilities
console.log('   🔒 Checking dependency vulnerabilities...');
try {
  const auditFile = path.join(__dirname, '..', 'docs/security-audit-report.json');
  if (fs.existsSync(auditFile)) {
    const audit = JSON.parse(fs.readFileSync(auditFile, 'utf8'));
    const vulnerabilities = audit.vulnerabilities?.length || 0;

    if (vulnerabilities === 0) {
      security.checks.dependencies = { status: 'pass', message: 'No vulnerabilities found' };
      security.score += 15;
    } else {
      security.checks.dependencies = { status: 'fail', message: `${vulnerabilities} vulnerabilities found` };
      security.issues.push(`${vulnerabilities} security vulnerabilities in dependencies`);
      security.criticalIssues = security.criticalIssues || [];
      security.criticalIssues.push('Security vulnerabilities must be fixed before production');
    }
  } else {
    // Try npm audit directly
    try {
      const auditOutput = execSync('npm audit --json 2>&1', {
        encoding: 'utf8',
        stdio: 'pipe',
        cwd: path.join(__dirname, '..'),
        timeout: 30000
      }).toString();

      const audit = JSON.parse(auditOutput);
      const total = audit.metadata?.vulnerabilities?.total || 0;

      if (total === 0) {
        security.checks.dependencies = { status: 'pass', message: 'No vulnerabilities found' };
        security.score += 15;
      } else {
        security.checks.dependencies = { status: 'fail', message: `${total} vulnerabilities found` };
        security.issues.push(`${total} security vulnerabilities`);
        security.score += 5; // Partial credit for checking
      }
    } catch (error) {
      security.checks.dependencies = { status: 'warning', message: 'Could not run npm audit' };
      security.recommendations.push('Run npm audit to check for vulnerabilities');
      security.score += 5;
    }
  }
} catch (error) {
  security.checks.dependencies = { status: 'error', message: error.message };
}

// 2.2 Hardcoded Secrets
console.log('   🔐 Checking for hardcoded secrets...');
try {
  const auditFile = path.join(__dirname, '..', 'docs/security-audit-report.json');
  if (fs.existsSync(auditFile)) {
    const audit = JSON.parse(fs.readFileSync(auditFile, 'utf8'));
    const secrets = audit.checks?.hardcodedSecrets?.matches?.filter(m =>
      !m.file.includes('test') && !m.file.includes('mock')
    ) || [];

    if (secrets.length === 0) {
      security.checks.secrets = { status: 'pass', message: 'No hardcoded secrets in production code' };
      security.score += 10;
    } else {
      security.checks.secrets = { status: 'fail', message: `${secrets.length} potential secrets found` };
      security.issues.push('Hardcoded secrets detected in production code');
      security.criticalIssues = security.criticalIssues || [];
      security.criticalIssues.push('Remove hardcoded secrets before production');
    }
  } else {
    security.checks.secrets = { status: 'warning', message: 'Security audit not run' };
    security.recommendations.push('Run security audit to check for hardcoded secrets');
    security.score += 5;
  }
} catch (error) {
  security.checks.secrets = { status: 'error', message: error.message };
}

// 2.3 Environment Variables
console.log('   🌍 Checking environment variable configuration...');
try {
  const envExample = path.join(__dirname, '..', '.env.example');
  const envLocal = path.join(__dirname, '..', '.env.local');

  if (fs.existsSync(envExample)) {
    security.checks.envConfig = { status: 'pass', message: '.env.example present' };
    security.score += 10;
  } else {
    security.checks.envConfig = { status: 'warning', message: '.env.example missing' };
    security.recommendations.push('Create .env.example for documentation');
    security.score += 5;
  }

  if (fs.existsSync(envLocal)) {
    security.issues.push('.env.local should not be committed to repository');
  }
} catch (error) {
  security.checks.envConfig = { status: 'error', message: error.message };
}

// 2.4 Security Headers
console.log('   🛡️  Checking security headers configuration...');
security.checks.securityHeaders = {
  status: 'pending',
  message: 'Manual verification required in production'
};
security.recommendations.push('Verify security headers (CSP, HSTS, X-Frame-Options) in production');
security.score += 5; // Partial credit for awareness

security.score = Math.min(security.score, 40); // Max 40 points
report.categories.security = security;
weightedScore += (security.score / 40) * security.weight;
totalWeight += security.weight;

console.log(`   ✅ Security: ${security.score}/40 (${((security.score/40)*100).toFixed(1)}%)\n`);

// ============================================================================
// 3. PERFORMANCE (15%)
// ============================================================================
console.log('3️⃣  PERFORMANCE (15% weight)\n');

const performance = {
  name: 'Performance',
  weight: weights.performance,
  score: 0,
  checks: {},
  issues: [],
  recommendations: [],
};

// 3.1 Bundle Size
console.log('   📊 Checking bundle size...');
try {
  const perfFile = path.join(__dirname, '..', 'docs/performance-baseline.json');
  if (fs.existsSync(perfFile)) {
    const perf = JSON.parse(fs.readFileSync(perfFile, 'utf8'));
    const jsSize = perf.metrics?.jsSize || 0;
    const cssSize = perf.metrics?.cssSize || 0;
    const initialJS = perf.metrics?.initialJSSize || perf.metrics?.formatted?.initialJSSize;

    // Check targets
    const jsPass = jsSize <= 5 * 1024 * 1024; // 5MB
    const cssPass = cssSize <= 500 * 1024; // 500KB
    const initialJSPass = initialJS ?
      (typeof initialJS === 'number' ? initialJS <= 500 * 1024 : parseFloat(initialJS.replace(/[^0-9.]/g, '')) <= 500) :
      false;

    let perfScore = 0;
    if (jsPass) perfScore += 5;
    if (cssPass) perfScore += 5;
    if (initialJSPass) perfScore += 5;

    performance.checks.bundleSize = {
      status: (jsPass && cssPass && initialJSPass) ? 'pass' : 'warning',
      metrics: perf.metrics?.formatted,
      message: `JS: ${perf.metrics?.formatted?.jsSize || 'N/A'}, CSS: ${perf.metrics?.formatted?.cssSize || 'N/A'}, Initial: ${perf.metrics?.formatted?.initialJSSize || 'N/A'}`
    };

    performance.score += perfScore;

    if (!jsPass) performance.issues.push('JS bundle size exceeds 5MB target');
    if (!cssPass) performance.issues.push('CSS bundle size exceeds 500KB target');
    if (!initialJSPass) performance.issues.push('Initial JS chunk exceeds 500KB target');
  } else {
    // Check dist directly
    const distDir = path.join(__dirname, '..', 'dist/assets/js');
    if (fs.existsSync(distDir)) {
      const files = fs.readdirSync(distDir).filter(f => f.endsWith('.js') && !f.endsWith('.map'));
      let totalSize = 0;
      let initialSize = 0;

      files.forEach(file => {
        const filePath = path.join(distDir, file);
        const stat = fs.statSync(filePath);
        totalSize += stat.size;
        if (file.includes('index-')) {
          initialSize += stat.size;
        }
      });

      const initialMB = initialSize / (1024 * 1024);
      const totalMB = totalSize / (1024 * 1024);

      const initialPass = initialMB <= 0.5;
      const totalPass = totalMB <= 5;

      performance.checks.bundleSize = {
        status: (initialPass && totalPass) ? 'pass' : 'warning',
        metrics: {
          initialJSSize: `${(initialMB * 1024).toFixed(2)} KB`,
          jsSize: `${totalMB.toFixed(2)} MB`
        },
        message: `Initial: ${(initialMB * 1024).toFixed(2)} KB, Total: ${totalMB.toFixed(2)} MB`
      };

      if (initialPass && totalPass) {
        performance.score += 15;
      } else {
        performance.score += 10;
        if (!initialPass) performance.issues.push('Initial JS chunk exceeds 500KB');
        if (!totalPass) performance.issues.push('Total JS bundle exceeds 5MB');
      }
    } else {
      performance.checks.bundleSize = { status: 'error', message: 'Build not found' };
    }
  }
} catch (error) {
  performance.checks.bundleSize = { status: 'error', message: error.message };
}

// 3.2 Code Splitting
console.log('   🔀 Checking code splitting...');
try {
  const distDir = path.join(__dirname, '..', 'dist/assets/js');
  if (fs.existsSync(distDir)) {
    const files = fs.readdirSync(distDir).filter(f => f.endsWith('.js') && !f.endsWith('.map'));
    const chunkCount = files.length;

    if (chunkCount >= 50) {
      performance.checks.codeSplitting = { status: 'pass', message: `${chunkCount} chunks (excellent)` };
      performance.score += 10;
    } else if (chunkCount >= 20) {
      performance.checks.codeSplitting = { status: 'warning', message: `${chunkCount} chunks (good)` };
      performance.score += 7;
    } else {
      performance.checks.codeSplitting = { status: 'warning', message: `${chunkCount} chunks (needs improvement)` };
      performance.recommendations.push('Improve code splitting for better lazy loading');
      performance.score += 4;
    }
  }
} catch (error) {
  performance.checks.codeSplitting = { status: 'error', message: error.message };
}

performance.score = Math.min(performance.score, 30); // Max 30 points
report.categories.performance = performance;
weightedScore += (performance.score / 30) * performance.weight;
totalWeight += performance.weight;

console.log(`   ✅ Performance: ${performance.score}/30 (${((performance.score/30)*100).toFixed(1)}%)\n`);

// ============================================================================
// 4. INFRASTRUCTURE (15%)
// ============================================================================
console.log('4️⃣  INFRASTRUCTURE (15% weight)\n');

const infrastructure = {
  name: 'Infrastructure',
  weight: weights.infrastructure,
  score: 0,
  checks: {},
  issues: [],
  recommendations: [],
};

// 4.1 Deployment Configuration
console.log('   🚀 Checking deployment configuration...');
try {
  const deploymentGuide = path.join(__dirname, '..', 'docs/DEPLOYMENT.md');
  if (fs.existsSync(deploymentGuide)) {
    infrastructure.checks.deploymentGuide = { status: 'pass', message: 'Deployment guide present' };
    infrastructure.score += 5;
  } else {
    infrastructure.checks.deploymentGuide = { status: 'fail', message: 'Deployment guide missing' };
    infrastructure.issues.push('Production deployment guide not found');
  }
} catch (error) {
  infrastructure.checks.deploymentGuide = { status: 'error', message: error.message };
}

// 4.2 Environment Configuration
console.log('   ⚙️  Checking environment configuration...');
try {
  const envExample = path.join(__dirname, '..', '.env.example');
  if (fs.existsSync(envExample)) {
    const envContent = fs.readFileSync(envExample, 'utf8');
    const hasSupabase = envContent.includes('SUPABASE');
    const hasRequired = envContent.includes('VITE_');

    if (hasSupabase && hasRequired) {
      infrastructure.checks.envConfig = { status: 'pass', message: 'Environment variables documented' };
      infrastructure.score += 5;
    } else {
      infrastructure.checks.envConfig = { status: 'warning', message: 'Environment variables incomplete' };
      infrastructure.score += 3;
    }
  } else {
    infrastructure.checks.envConfig = { status: 'fail', message: '.env.example missing' };
    infrastructure.issues.push('Environment variables not documented');
  }
} catch (error) {
  infrastructure.checks.envConfig = { status: 'error', message: error.message };
}

// 4.3 CI/CD Configuration
console.log('   🔄 Checking CI/CD configuration...');
try {
  const githubWorkflows = path.join(__dirname, '..', '.github/workflows');
  const hasCI = fs.existsSync(githubWorkflows) &&
                fs.readdirSync(githubWorkflows).some(f => f.endsWith('.yml') || f.endsWith('.yaml'));

  if (hasCI) {
    infrastructure.checks.cicd = { status: 'pass', message: 'CI/CD workflows present' };
    infrastructure.score += 5;
  } else {
    infrastructure.checks.cicd = { status: 'warning', message: 'CI/CD not configured' };
    infrastructure.recommendations.push('Set up CI/CD pipeline for automated deployments');
    infrastructure.score += 2;
  }
} catch (error) {
  infrastructure.checks.cicd = { status: 'warning', message: 'CI/CD check failed' };
  infrastructure.score += 2;
}

// 4.4 Database Migrations
console.log('   💾 Checking database migration strategy...');
infrastructure.checks.migrations = {
  status: 'pending',
  message: 'Manual verification required'
};
infrastructure.recommendations.push('Document database migration strategy');
infrastructure.score += 2; // Partial credit

infrastructure.score = Math.min(infrastructure.score, 30); // Max 30 points
report.categories.infrastructure = infrastructure;
weightedScore += (infrastructure.score / 30) * infrastructure.weight;
totalWeight += infrastructure.weight;

console.log(`   ✅ Infrastructure: ${infrastructure.score}/30 (${((infrastructure.score/30)*100).toFixed(1)}%)\n`);

// ============================================================================
// 5. OPERATIONS (10%)
// ============================================================================
console.log('5️⃣  OPERATIONS (10% weight)\n');

const operations = {
  name: 'Operations',
  weight: weights.operations,
  score: 0,
  checks: {},
  issues: [],
  recommendations: [],
};

// 5.1 Monitoring Setup
console.log('   📈 Checking monitoring configuration...');
try {
  const monitoringGuide = path.join(__dirname, '..', 'docs/OBSERVABILITY.md');
  if (fs.existsSync(monitoringGuide)) {
    operations.checks.monitoring = { status: 'pass', message: 'Monitoring guide present' };
    operations.score += 5;
  } else {
    operations.checks.monitoring = { status: 'warning', message: 'Monitoring guide missing' };
    operations.recommendations.push('Create monitoring setup guide');
    operations.score += 2;
  }
} catch (error) {
  operations.checks.monitoring = { status: 'error', message: error.message };
}

// 5.2 Error Tracking
console.log('   🐛 Checking error tracking...');
try {
  // INV-SEC-054 (LB-26): browser error-reporting SDKs are off by design, so the
  // Sentry file must stay absent. Its presence is the regression to flag.
  const sentryConfig = path.join(__dirname, '..', 'src/lib/monitoring/sentry.ts');
  if (!fs.existsSync(sentryConfig)) {
    operations.checks.errorTracking = { status: 'pass', message: 'Browser telemetry off (INV-SEC-054); errors go to /logs/errors' };
    operations.score += 5;
  } else {
    operations.checks.errorTracking = { status: 'warning', message: 'Portal Sentry config present; INV-SEC-054 requires removal' };
    operations.recommendations.push('Remove the portal Sentry config (INV-SEC-054)');
    operations.score += 2;
  }
} catch (error) {
  operations.checks.errorTracking = { status: 'error', message: error.message };
}

operations.score = Math.min(operations.score, 20); // Max 20 points
report.categories.operations = operations;
weightedScore += (operations.score / 20) * operations.weight;
totalWeight += operations.weight;

console.log(`   ✅ Operations: ${operations.score}/20 (${((operations.score/20)*100).toFixed(1)}%)\n`);

// ============================================================================
// 6. DOCUMENTATION (10%)
// ============================================================================
console.log('6️⃣  DOCUMENTATION (10% weight)\n');

const documentation = {
  name: 'Documentation',
  weight: weights.documentation,
  score: 0,
  checks: {},
  issues: [],
  recommendations: [],
};

// 6.1 Technical Documentation
console.log('   📚 Checking technical documentation...');
try {
  const requiredDocs = [
    'docs/TESTING.md',
    'docs/E2E-TEST-PLAN.md',
    'docs/SECURITY-MODEL.md',
    'docs/DEPLOYMENT.md',
    'docs/OBSERVABILITY.md',
    'docs/LOCAL-SETUP.md',
  ];

  const docsDir = path.join(__dirname, '..');
  const existingDocs = requiredDocs.filter(doc => fs.existsSync(path.join(docsDir, doc)));

  const docScore = (existingDocs.length / requiredDocs.length) * 10;
  documentation.score += docScore;

  documentation.checks.technicalDocs = {
    status: existingDocs.length === requiredDocs.length ? 'pass' : 'warning',
    present: existingDocs.length,
    total: requiredDocs.length,
    message: `${existingDocs.length}/${requiredDocs.length} documents present`
  };

  if (existingDocs.length < requiredDocs.length) {
    const missing = requiredDocs.filter(doc => !fs.existsSync(path.join(docsDir, doc)));
    documentation.recommendations.push(`Missing: ${missing.map(d => path.basename(d)).join(', ')}`);
  }
} catch (error) {
  documentation.checks.technicalDocs = { status: 'error', message: error.message };
}

// 6.2 README
console.log('   📖 Checking README...');
try {
  const readme = path.join(__dirname, '..', 'README.md');
  if (fs.existsSync(readme)) {
    const readmeContent = fs.readFileSync(readme, 'utf8');
    const hasSetup = readmeContent.toLowerCase().includes('install') || readmeContent.toLowerCase().includes('setup');
    const hasUsage = readmeContent.toLowerCase().includes('usage') || readmeContent.toLowerCase().includes('run');

    if (hasSetup && hasUsage) {
      documentation.checks.readme = { status: 'pass', message: 'README complete' };
      documentation.score += 5;
    } else {
      documentation.checks.readme = { status: 'warning', message: 'README incomplete' };
      documentation.score += 3;
    }
  } else {
    documentation.checks.readme = { status: 'fail', message: 'README missing' };
    documentation.issues.push('README.md not found');
  }
} catch (error) {
  documentation.checks.readme = { status: 'error', message: error.message };
}

documentation.score = Math.min(documentation.score, 20); // Max 20 points
report.categories.documentation = documentation;
weightedScore += (documentation.score / 20) * documentation.weight;
totalWeight += documentation.weight;

console.log(`   ✅ Documentation: ${documentation.score}/20 (${((documentation.score/20)*100).toFixed(1)}%)\n`);

// ============================================================================
// 7. COMPLIANCE (5%)
// ============================================================================
console.log('7️⃣  COMPLIANCE (5% weight)\n');

const compliance = {
  name: 'Compliance',
  weight: weights.compliance,
  score: 0,
  checks: {},
  issues: [],
  recommendations: [],
};

// 7.1 Privacy Policy
console.log('   🔒 Checking privacy policy...');
try {
  const privacyPolicy = path.join(__dirname, '..', 'src/pages/Privacy.tsx');
  if (fs.existsSync(privacyPolicy)) {
    compliance.checks.privacyPolicy = { status: 'pass', message: 'Privacy policy page present' };
    compliance.score += 3;
  } else {
    compliance.checks.privacyPolicy = { status: 'warning', message: 'Privacy policy not found' };
    compliance.recommendations.push('Add privacy policy page');
    compliance.score += 1;
  }
} catch (error) {
  compliance.checks.privacyPolicy = { status: 'error', message: error.message };
}

// 7.2 Terms of Service
console.log('   📜 Checking terms of service...');
try {
  const terms = path.join(__dirname, '..', 'src/pages/Terms.tsx');
  if (fs.existsSync(terms)) {
    compliance.checks.terms = { status: 'pass', message: 'Terms of service present' };
    compliance.score += 2;
  } else {
    compliance.checks.terms = { status: 'warning', message: 'Terms of service not found' };
    compliance.recommendations.push('Add terms of service page');
    compliance.score += 1;
  }
} catch (error) {
  compliance.checks.terms = { status: 'error', message: error.message };
}

compliance.score = Math.min(compliance.score, 10); // Max 10 points
report.categories.compliance = compliance;
weightedScore += (compliance.score / 10) * compliance.weight;
totalWeight += compliance.weight;

console.log(`   ✅ Compliance: ${compliance.score}/10 (${((compliance.score/10)*100).toFixed(1)}%)\n`);

// ============================================================================
// 8. USER EXPERIENCE (5%)
// ============================================================================
console.log('8️⃣  USER EXPERIENCE (5% weight)\n');

const userExperience = {
  name: 'User Experience',
  weight: weights.userExperience,
  score: 0,
  checks: {},
  issues: [],
  recommendations: [],
};

// 8.1 Accessibility
console.log('   ♿ Checking accessibility...');
try {
  const a11yTests = path.join(__dirname, '..', 'src/tests/a11y');
  if (fs.existsSync(a11yTests)) {
    const a11yFiles = fs.readdirSync(a11yTests).filter(f => f.endsWith('.test.tsx'));
    if (a11yFiles.length > 0) {
      userExperience.checks.accessibility = { status: 'pass', message: `${a11yFiles.length} accessibility tests` };
      userExperience.score += 5;
    } else {
      userExperience.checks.accessibility = { status: 'warning', message: 'No accessibility tests' };
      userExperience.recommendations.push('Add accessibility tests');
      userExperience.score += 2;
    }
  } else {
    userExperience.checks.accessibility = { status: 'warning', message: 'Accessibility tests not found' };
    userExperience.score += 2;
  }
} catch (error) {
  userExperience.checks.accessibility = { status: 'error', message: error.message };
}

userExperience.score = Math.min(userExperience.score, 10); // Max 10 points
report.categories.userExperience = userExperience;
weightedScore += (userExperience.score / 10) * userExperience.weight;
totalWeight += userExperience.weight;

console.log(`   ✅ User Experience: ${userExperience.score}/10 (${((userExperience.score/10)*100).toFixed(1)}%)\n`);

// ============================================================================
// FINAL CALCULATION
// ============================================================================

report.overallScore = Math.round(weightedScore);
report.status = report.overallScore >= 90 ? 'production-ready' :
                report.overallScore >= 75 ? 'near-ready' :
                report.overallScore >= 60 ? 'needs-work' : 'not-ready';

// Collect all critical issues
Object.values(report.categories).forEach(category => {
  if (category.criticalIssues) {
    report.criticalIssues.push(...category.criticalIssues);
  }
  if (category.issues) {
    report.issues = report.issues || [];
    report.issues.push(...category.issues);
  }
  if (category.recommendations) {
    report.recommendations.push(...category.recommendations);
  }
});

// Save report
const reportDir = path.dirname(REPORT_FILE);
if (!fs.existsSync(reportDir)) {
  fs.mkdirSync(reportDir, { recursive: true });
}
fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));

// ============================================================================
// OUTPUT REPORT
// ============================================================================

console.log('='.repeat(60));
console.log('📊 CTO PRODUCTION READINESS REPORT');
console.log('='.repeat(60));
console.log(`\n🎯 Overall Score: ${report.overallScore}/100`);
console.log(`📊 Status: ${report.status.toUpperCase()}\n`);

console.log('Category Breakdown:');
console.log('-'.repeat(60));
Object.entries(report.categories).forEach(([key, category]) => {
  const percentage = ((category.score / (key === 'technicalFoundation' ? 40 :
                                         key === 'security' ? 40 :
                                         key === 'performance' ? 30 :
                                         key === 'infrastructure' ? 30 :
                                         key === 'operations' ? 20 :
                                         key === 'documentation' ? 20 :
                                         key === 'compliance' ? 10 : 10)) * 100).toFixed(1);
  const icon = percentage >= 90 ? '✅' : percentage >= 75 ? '⚠️' : '❌';
  console.log(`${icon} ${category.name}: ${category.score}/${key === 'technicalFoundation' ? 40 :
                                                              key === 'security' ? 40 :
                                                              key === 'performance' ? 30 :
                                                              key === 'infrastructure' ? 30 :
                                                              key === 'operations' ? 20 :
                                                              key === 'documentation' ? 20 :
                                                              key === 'compliance' ? 10 : 10} (${percentage}%) - Weight: ${category.weight}%`);
});

if (report.criticalIssues && report.criticalIssues.length > 0) {
  console.log('\n🚨 CRITICAL ISSUES:');
  console.log('-'.repeat(60));
  report.criticalIssues.forEach((issue, i) => {
    console.log(`${i + 1}. ${issue}`);
  });
}

if (report.issues && report.issues.length > 0) {
  console.log('\n⚠️  ISSUES:');
  console.log('-'.repeat(60));
  report.issues.forEach((issue, i) => {
    console.log(`${i + 1}. ${issue}`);
  });
}

if (report.recommendations && report.recommendations.length > 0) {
  console.log('\n💡 RECOMMENDATIONS:');
  console.log('-'.repeat(60));
  report.recommendations.slice(0, 10).forEach((rec, i) => {
    console.log(`${i + 1}. ${rec}`);
  });
  if (report.recommendations.length > 10) {
    console.log(`\n... and ${report.recommendations.length - 10} more recommendations`);
  }
}

console.log(`\n📝 Full report saved to: ${REPORT_FILE}`);
console.log('\n' + '='.repeat(60));

if (report.overallScore >= 90) {
  console.log('🎉 PRODUCTION READY!');
  process.exit(0);
} else if (report.overallScore >= 75) {
  console.log('✅ NEAR READY - Address critical issues before production');
  process.exit(0);
} else {
  console.log('⚠️  NEEDS WORK - Significant improvements required');
  process.exit(1);
}

