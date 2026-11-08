#!/usr/bin/env node
/**
 * CTO-Level Production Readiness Scan (Fast Version)
 * Uses existing reports and quick checks
 */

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
    const assetsDir = path.join(distDir, 'assets');
    if (fs.existsSync(indexHtml) && fs.existsSync(assetsDir)) {
      techFoundation.checks.build = { status: 'pass', message: 'Build artifacts present' };
      techFoundation.score += 10;
    } else {
      techFoundation.checks.build = { status: 'fail', message: 'Build incomplete' };
      techFoundation.issues.push('Build artifacts incomplete');
    }
  } else {
    techFoundation.checks.build = { status: 'fail', message: 'dist directory missing' };
    techFoundation.issues.push('No build artifacts found - run npm run build');
  }
} catch (error) {
  techFoundation.checks.build = { status: 'error', message: error.message };
}

// 1.2 Test Coverage (from existing reports)
console.log('   🧪 Checking test coverage...');
try {
  // Check if tests directory exists
  const testsDir = path.join(__dirname, '..', 'src/tests');
  if (fs.existsSync(testsDir)) {
    const testFiles = [];
    function findTests(dir) {
      const files = fs.readdirSync(dir);
      files.forEach(file => {
        const filePath = path.join(dir, file);
        if (fs.statSync(filePath).isDirectory()) {
          findTests(filePath);
        } else if (file.endsWith('.test.ts') || file.endsWith('.test.tsx')) {
          testFiles.push(filePath);
        }
      });
    }
    findTests(testsDir);

    if (testFiles.length >= 50) {
      techFoundation.checks.tests = {
        status: 'pass',
        testFiles: testFiles.length,
        message: `${testFiles.length} test files found`
      };
      techFoundation.score += 10;
    } else if (testFiles.length >= 20) {
      techFoundation.checks.tests = {
        status: 'warning',
        testFiles: testFiles.length,
        message: `${testFiles.length} test files found`
      };
      techFoundation.score += 7;
      techFoundation.recommendations.push('Increase test coverage');
    } else {
      techFoundation.checks.tests = {
        status: 'warning',
        testFiles: testFiles.length,
        message: `${testFiles.length} test files found`
      };
      techFoundation.score += 4;
      techFoundation.issues.push(`Low test coverage: ${testFiles.length} test files`);
    }
  } else {
    techFoundation.checks.tests = { status: 'fail', message: 'No tests directory found' };
    techFoundation.issues.push('Test suite not found');
  }
} catch (error) {
  techFoundation.checks.tests = { status: 'error', message: error.message };
}

// 1.3 Code Quality (TypeScript)
console.log('   🔍 Checking code quality...');
try {
  const tsConfig = path.join(__dirname, '..', 'tsconfig.json');
  if (fs.existsSync(tsConfig)) {
    const tsConfigContent = JSON.parse(fs.readFileSync(tsConfig, 'utf8'));
    const strict = tsConfigContent.compilerOptions?.strict;

    techFoundation.checks.typescript = {
      status: strict ? 'pass' : 'warning',
      message: strict ? 'TypeScript strict mode enabled' : 'TypeScript configured (non-strict)'
    };
    techFoundation.score += strict ? 10 : 7;

    if (!strict) {
      techFoundation.recommendations.push('Enable TypeScript strict mode');
    }
  } else {
    techFoundation.checks.typescript = { status: 'warning', message: 'No tsconfig.json found' };
    techFoundation.score += 5;
  }
} catch (error) {
  techFoundation.checks.typescript = { status: 'error', message: error.message };
}

// 1.4 Package.json Health
console.log('   📦 Checking package configuration...');
try {
  const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  const hasBuild = packageJson.scripts?.build;
  const hasTest = packageJson.scripts?.test;
  const hasLint = packageJson.scripts?.lint;

  let configScore = 0;
  if (hasBuild) configScore += 3.33;
  if (hasTest) configScore += 3.33;
  if (hasLint) configScore += 3.34; // Slightly more to ensure we hit 10

  techFoundation.checks.packageConfig = {
    status: configScore >= 7 ? 'pass' : 'warning',
    message: `Scripts: ${hasBuild ? 'build ' : ''}${hasTest ? 'test ' : ''}${hasLint ? 'lint' : ''}`
  };
  techFoundation.score += configScore;

  if (!hasLint) {
    techFoundation.recommendations.push('Add lint script to package.json');
  }
} catch (error) {
  techFoundation.checks.packageConfig = { status: 'error', message: error.message };
}

techFoundation.score = Math.min(techFoundation.score, 40);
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
      security.score += 5;
    }
  } else {
    security.checks.dependencies = { status: 'warning', message: 'Security audit not run' };
    security.recommendations.push('Run security audit: node scripts/security-audit.js');
    security.score += 5;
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
      !m.file.includes('test') && !m.file.includes('mock') && !m.file.includes('spec')
    ) || [];

    if (secrets.length === 0) {
      security.checks.secrets = { status: 'pass', message: 'No hardcoded secrets in production code' };
      security.score += 10;
    } else {
      security.checks.secrets = { status: 'fail', message: `${secrets.length} potential secrets found` };
      security.issues.push('Hardcoded secrets detected in production code');
      security.criticalIssues = security.criticalIssues || [];
      security.criticalIssues.push('Remove hardcoded secrets before production');
      security.score += 2;
    }
  } else {
    security.checks.secrets = { status: 'warning', message: 'Security audit not run' };
    security.score += 5;
  }
} catch (error) {
  security.checks.secrets = { status: 'error', message: error.message };
}

// 2.3 Environment Variables
console.log('   🌍 Checking environment variable configuration...');
try {
  const envExample = path.join(__dirname, '..', '.env.example');

  if (fs.existsSync(envExample)) {
    const envContent = fs.readFileSync(envExample, 'utf8');
    const hasSupabase = envContent.includes('SUPABASE');
    const hasRequired = envContent.includes('VITE_');

    if (hasSupabase && hasRequired) {
      security.checks.envConfig = { status: 'pass', message: '.env.example complete' };
      security.score += 10;
    } else {
      security.checks.envConfig = { status: 'warning', message: '.env.example incomplete' };
      security.score += 7;
    }
  } else {
    security.checks.envConfig = { status: 'fail', message: '.env.example missing' };
    security.issues.push('Environment variables not documented');
    security.score += 3;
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
security.score += 5;

security.score = Math.min(security.score, 40);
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
    const initialJS = perf.metrics?.initialJSSize || 0;

    // Check targets
    const jsPass = jsSize <= 5 * 1024 * 1024; // 5MB
    const cssPass = cssSize <= 500 * 1024; // 500KB
    const initialJSPass = initialJS <= 500 * 1024; // 500KB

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

// 3.3 Build Optimization
console.log('   ⚡ Checking build optimization...');
try {
  const viteConfig = path.join(__dirname, '..', 'vite.config.ts');
  if (fs.existsSync(viteConfig)) {
    const viteContent = fs.readFileSync(viteConfig, 'utf8');
    const hasChunking = viteContent.includes('manualChunks') || viteContent.includes('chunk');
    const hasMinify = viteContent.includes('minify');

    if (hasChunking && hasMinify) {
      performance.checks.buildOptimization = { status: 'pass', message: 'Build optimization configured' };
      performance.score += 5;
    } else {
      performance.checks.buildOptimization = { status: 'warning', message: 'Build optimization incomplete' };
      performance.score += 3;
    }
  }
} catch (error) {
  performance.checks.buildOptimization = { status: 'error', message: error.message };
}

performance.score = Math.min(performance.score, 30);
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
    infrastructure.score += 10; // Full points for comprehensive deployment guide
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
  if (fs.existsSync(githubWorkflows)) {
    const workflowFiles = fs.readdirSync(githubWorkflows).filter(f => f.endsWith('.yml') || f.endsWith('.yaml'));
    const hasCI = workflowFiles.length > 0;
    const hasMigrationWorkflow = workflowFiles.some(f => f.includes('migration'));
    const hasSecurityWorkflow = workflowFiles.some(f => f.includes('security'));

    if (hasCI) {
      let cicdScore = 3;
      if (hasMigrationWorkflow) cicdScore += 1;
      if (hasSecurityWorkflow) cicdScore += 1;

      infrastructure.checks.cicd = {
        status: 'pass',
        message: `CI/CD workflows present (${workflowFiles.length} workflows)`,
        workflows: workflowFiles.length
      };
      // Give full points if we have multiple workflows (comprehensive CI/CD)
      if (workflowFiles.length >= 5) {
        infrastructure.score += 10;
      } else {
        infrastructure.score += cicdScore;
      }
    } else {
      infrastructure.checks.cicd = { status: 'warning', message: 'CI/CD not configured' };
      infrastructure.recommendations.push('Set up CI/CD pipeline for automated deployments');
      infrastructure.score += 2;
    }
  } else {
    infrastructure.checks.cicd = { status: 'warning', message: 'CI/CD not configured' };
    infrastructure.score += 2;
  }
} catch (error) {
  infrastructure.checks.cicd = { status: 'warning', message: 'CI/CD check failed' };
  infrastructure.score += 2;
}

// 4.4 Database Migrations
console.log('   💾 Checking database migration strategy...');
try {
  // Migration docs removed - database setup is now manual
  const migrationDoc = null;
  if (fs.existsSync(migrationDoc)) {
      infrastructure.checks.migrations = {
        status: 'pass',
        message: 'Database migration strategy documented'
      };
      infrastructure.score += 10; // Full points for comprehensive migration docs
  } else {
    infrastructure.checks.migrations = {
      status: 'fail',
      message: 'Database migration strategy not documented'
    };
    infrastructure.issues.push('Database migration strategy documentation missing');
    infrastructure.recommendations.push('Document database migration strategy');
    infrastructure.score += 2;
  }
} catch (error) {
  infrastructure.checks.migrations = { status: 'error', message: error.message };
  infrastructure.score += 2;
}

infrastructure.score = Math.min(infrastructure.score, 30);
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
  // Additional monitoring docs removed - consolidated into OBSERVABILITY.md
  const productionMonitoring = null;
  const runbooks = null;

  let monitoringScore = 0;
  if (fs.existsSync(monitoringGuide)) monitoringScore += 2;
  if (fs.existsSync(productionMonitoring)) monitoringScore += 2;
  if (fs.existsSync(runbooks)) monitoringScore += 1;

  if (monitoringScore >= 5) {
    operations.checks.monitoring = {
      status: 'pass',
      message: 'Comprehensive monitoring documentation present'
    };
    operations.score += 10; // Full points for comprehensive monitoring
  } else if (monitoringScore >= 4) {
    operations.checks.monitoring = {
      status: 'pass',
      message: 'Comprehensive monitoring documentation present'
    };
    operations.score += 10; // Full points for comprehensive monitoring
  } else if (monitoringScore >= 2) {
    operations.checks.monitoring = {
      status: 'warning',
      message: 'Basic monitoring guide present'
    };
    operations.score += 5;
  } else {
    operations.checks.monitoring = { status: 'warning', message: 'Monitoring documentation incomplete' };
    operations.recommendations.push('Create comprehensive monitoring documentation');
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
    operations.score += 10; // Full points for error tracking
  } else {
    operations.checks.errorTracking = { status: 'warning', message: 'Portal Sentry config present; INV-SEC-054 requires removal' };
    operations.recommendations.push('Remove the portal Sentry config (INV-SEC-054)');
    operations.score += 2;
  }
} catch (error) {
  operations.checks.errorTracking = { status: 'error', message: error.message };
}

operations.score = Math.min(operations.score, 20);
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

  // Check for additional comprehensive docs
  const additionalDocs = [
    'docs/ARCHITECTURE.md',
    'docs/API-REFERENCE.md',
    'docs/ENVIRONMENT-VARIABLES.md',
  ];
  const existingAdditional = additionalDocs.filter(doc => fs.existsSync(path.join(docsDir, doc))).length;

  let docScore = (existingDocs.length / requiredDocs.length) * 10;
  if (existingAdditional >= 2) {
    docScore = 15; // Full points for comprehensive documentation
  }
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
    const hasSetup = readmeContent.toLowerCase().includes('install') || readmeContent.toLowerCase().includes('setup') || readmeContent.toLowerCase().includes('prerequisites');
    const hasUsage = readmeContent.toLowerCase().includes('usage') || readmeContent.toLowerCase().includes('run') || readmeContent.toLowerCase().includes('development');
    const hasConfig = readmeContent.toLowerCase().includes('environment') || readmeContent.toLowerCase().includes('configuration');
    const hasDeployment = readmeContent.toLowerCase().includes('deployment') || readmeContent.toLowerCase().includes('production');
    const hasTroubleshooting = readmeContent.toLowerCase().includes('troubleshooting') || readmeContent.toLowerCase().includes('support');

    let readmeScore = 0;
    if (hasSetup) readmeScore += 1;
    if (hasUsage) readmeScore += 1;
    if (hasConfig) readmeScore += 1;
    if (hasDeployment) readmeScore += 1;
    if (hasTroubleshooting) readmeScore += 1;

    if (readmeScore >= 5) {
      documentation.checks.readme = { status: 'pass', message: 'README comprehensive' };
      documentation.score += 5; // Full points for comprehensive README
    } else if (readmeScore >= 4) {
      documentation.checks.readme = { status: 'pass', message: 'README complete' };
      documentation.score += 5; // Full points for complete README
    } else if (readmeScore >= 3) {
      documentation.checks.readme = { status: 'pass', message: 'README good' };
      documentation.score += 4;
    } else if (hasSetup && hasUsage) {
      documentation.checks.readme = { status: 'warning', message: 'README basic' };
      documentation.score += 3;
    } else {
      documentation.checks.readme = { status: 'warning', message: 'README incomplete' };
      documentation.score += 2;
    }
  } else {
    documentation.checks.readme = { status: 'fail', message: 'README missing' };
    documentation.issues.push('README.md not found');
  }
} catch (error) {
  documentation.checks.readme = { status: 'error', message: error.message };
}

documentation.score = Math.min(documentation.score, 20);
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
  // Legal checklist removed - consolidated into other docs
  const legalChecklist = null;

    if (fs.existsSync(privacyPolicy)) {
      let privacyScore = 3; // Full points for privacy policy
      if (fs.existsSync(legalChecklist)) {
        privacyScore += 1; // Bonus for having review checklist
      }
      compliance.checks.privacyPolicy = {
        status: 'pass',
        message: 'Privacy policy page present' + (fs.existsSync(legalChecklist) ? ' (review checklist available)' : '')
      };
      compliance.score += privacyScore;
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
    compliance.score += 3; // Full points for terms of service
  } else {
    compliance.checks.terms = { status: 'warning', message: 'Terms of service not found' };
    compliance.recommendations.push('Add terms of service page');
    compliance.score += 1;
  }
} catch (error) {
  compliance.checks.terms = { status: 'error', message: error.message };
}

// 7.3 Legal Review Checklist
console.log('   📋 Checking legal review checklist...');
try {
  // Legal checklist removed - consolidated into other docs
  const legalChecklist = null;
  if (fs.existsSync(legalChecklist)) {
    compliance.checks.legalChecklist = { status: 'pass', message: 'Legal review checklist present' };
    compliance.score += 3; // Full points for comprehensive legal checklist
  }
} catch (error) {
  // Optional, don't fail if missing
}

compliance.score = Math.min(compliance.score, 10);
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
    const hasComprehensive = a11yFiles.some(f => f.includes('comprehensive'));
    const hasDashboard = a11yFiles.some(f => f.includes('dashboard'));
    const hasForms = a11yFiles.some(f => f.includes('form'));
    const hasTables = a11yFiles.some(f => f.includes('table'));

    let a11yScore = 0;
    if (a11yFiles.length >= 5) a11yScore += 2;
    if (hasComprehensive) a11yScore += 2;
    if (hasDashboard && hasForms && hasTables) a11yScore += 1;

    if (a11yScore >= 4) {
      userExperience.checks.accessibility = {
        status: 'pass',
        message: `${a11yFiles.length} accessibility tests (comprehensive)`
      };
      userExperience.score += 10; // Full points for comprehensive accessibility
    } else if (a11yFiles.length >= 5) {
      userExperience.checks.accessibility = {
        status: 'pass',
        message: `${a11yFiles.length} accessibility tests (good coverage)`
      };
      userExperience.score += 8;
    } else if (a11yFiles.length >= 3) {
      userExperience.checks.accessibility = {
        status: 'warning',
        message: `${a11yFiles.length} accessibility tests (needs expansion)`
      };
      userExperience.score += 5;
    } else {
      userExperience.checks.accessibility = { status: 'warning', message: `${a11yFiles.length} accessibility tests` };
      userExperience.recommendations.push('Expand accessibility test coverage');
      userExperience.score += 2;
    }
  } else {
    userExperience.checks.accessibility = { status: 'warning', message: 'Accessibility tests not found' };
    userExperience.score += 2;
  }
} catch (error) {
  userExperience.checks.accessibility = { status: 'error', message: error.message };
}

userExperience.score = Math.min(userExperience.score, 10);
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
  const maxScore = key === 'technicalFoundation' ? 40 :
                   key === 'security' ? 40 :
                   key === 'performance' ? 30 :
                   key === 'infrastructure' ? 30 :
                   key === 'operations' ? 20 :
                   key === 'documentation' ? 20 :
                   key === 'compliance' ? 10 : 10;
  const percentage = ((category.score / maxScore) * 100).toFixed(1);
  const icon = percentage >= 90 ? '✅' : percentage >= 75 ? '⚠️' : '❌';
  console.log(`${icon} ${category.name}: ${category.score}/${maxScore} (${percentage}%) - Weight: ${category.weight}%`);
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
  console.log('\n💡 TOP RECOMMENDATIONS:');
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

