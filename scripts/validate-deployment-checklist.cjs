#!/usr/bin/env node
/**
 * Deployment Checklist Validation Script
 *
 * Verifies a bounded set of static deployment-configuration checks. It does
 * not run the canonical build/test/security battery, inspect live provider
 * settings, or authorize production deployment. Run from the monorepo root.
 *
 * Updated 2026-05-28: rewritten for the multi-surface architecture
 * (Vercel for portal, marketing, and backend; Supabase for db + auth +
 * edge functions). The pre-monorepo nginx.conf and the lovable.dev preview
 * domains are no longer in play.
 *
 * Usage:  node scripts/validate-deployment-checklist.cjs
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

function read(p) {
  try { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }
  catch { return null; }
}
function exists(p) {
  return fs.existsSync(path.join(ROOT, p));
}
function readDir(p) {
  try { return fs.readdirSync(path.join(ROOT, p)); }
  catch { return []; }
}
function walk(p, out = []) {
  const abs = path.join(ROOT, p);
  if (!fs.existsSync(abs)) return out;
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = path.join(p, entry.name);
    if (entry.isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}

const CRITICAL = [
  {
    id: 'portal-csp-prod',
    description: 'Portal Vercel CSP (root vercel.json, the single header layer) is production-grade (no preview/dev origins)',
    check() {
      const content = read('vercel.json');
      if (!content) return { passed: false, message: 'root vercel.json missing' };
      if (!/Content-Security-Policy/i.test(content)) return { passed: false, message: 'No CSP header configured in root vercel.json' };
      const banned = ['lovable.dev', 'lovable.app'];
      if (/script-src[^;]*'unsafe-inline'/i.test(content)) return { passed: false, message: "script-src includes 'unsafe-inline' — production CSP must not allow inline scripts" };
      for (const term of banned) if (content.includes(term)) return { passed: false, message: `Portal CSP still references ${term}` };
      return { passed: true, message: 'Portal CSP is production-grade' };
    },
  },
  {
    id: 'marketing-csp-prod',
    description: 'Marketing CSP is configured (proxy nonce or strict static header)',
    check() {
      // Q-12: marketing CSP is set per request by the Next.js proxy
      // with a strict-dynamic nonce (preferred over a static vercel.json header).
      const proxy = read('apps/marketing/src/proxy.ts') || read('apps/marketing/proxy.ts');
      const policy = read('apps/marketing/src/lib/security.ts');
      if (proxy && policy &&
          /createContentSecurityPolicyNonce/.test(proxy) &&
          /requestHeaders\.set\(['"]x-nonce['"]/.test(proxy) &&
          /request:\s*\{\s*headers:\s*requestHeaders\s*\}/s.test(proxy) &&
          /Content-Security-Policy/i.test(proxy) &&
          /'nonce-\$\{nonce\}'/.test(policy) &&
          /'strict-dynamic'/.test(policy) &&
          !/script-src[^\n;]*'unsafe-inline'/.test(policy)) {
        return { passed: true, message: 'Marketing CSP uses a per-request nonce and strict-dynamic' };
      }
      const content = read('apps/marketing/vercel.json');
      if (content && /Content-Security-Policy/i.test(content)) {
        return { passed: true, message: 'Marketing CSP via static vercel.json header' };
      }
      return { passed: false, message: 'No fail-closed nonce CSP found in apps/marketing/src/proxy.ts or vercel.json' };
    },
  },
  {
    id: 'rls-enabled',
    description: 'RLS is enabled on user data tables (tenant isolation)',
    check() {
      const migrationDir = 'supabase/migrations';
      if (!exists(migrationDir)) return { passed: false, message: 'supabase/migrations missing' };
      let enableCount = 0;
      for (const f of readDir(migrationDir)) {
        const body = read(path.join(migrationDir, f));
        if (!body) continue;
        const matches = body.match(/ENABLE ROW LEVEL SECURITY/g);
        if (matches) enableCount += matches.length;
      }
      if (enableCount < 50) return { passed: false, message: `Only ${enableCount} ENABLE ROW LEVEL SECURITY statements found — expected ≥50 for 340+ tables` };
      return { passed: true, message: `${enableCount} tables have RLS explicitly enabled in migrations` };
    },
  },
  {
    id: 'advisor-baseline',
    description: 'Supabase advisor baseline file is present and gate script exists',
    check() {
      if (!exists('supabase/advisor-baseline.json')) return { passed: false, message: 'supabase/advisor-baseline.json missing — advisor regression gate has no baseline' };
      if (!exists('scripts/check-supabase-advisor.mjs')) return { passed: false, message: 'scripts/check-supabase-advisor.mjs missing' };
      try {
        const baseline = JSON.parse(read('supabase/advisor-baseline.json'));
        // Schema established 2026-05-04: { updated_at, counts: { ERROR, WARN, INFO } }
        const counts = baseline.counts || baseline;
        const err = counts.ERROR ?? counts.error ?? counts.errors;
        const warn = counts.WARN ?? counts.warn ?? counts.warns;
        if (typeof err !== 'number' || typeof warn !== 'number') {
          return { passed: false, message: `advisor-baseline.json missing counts.ERROR / counts.WARN (saw keys: ${Object.keys(baseline).join(', ')})` };
        }
        if (err > 0) return { passed: false, message: `Baseline accepts ${err} ERROR findings — production must be 0` };
        return { passed: true, message: `Advisor baseline: 0 ERROR / ${warn} WARN (updated ${baseline.updated_at || 'unknown'})` };
      } catch (e) {
        return { passed: false, message: `advisor-baseline.json parse error: ${e.message}` };
      }
    },
  },
  {
    id: 'no-cors-wildcards-public-functions',
    description: 'Public Supabase edge functions do not use Access-Control-Allow-Origin: *',
    check() {
      const dir = 'supabase/functions';
      if (!exists(dir)) return { passed: true, message: 'No edge functions directory (n/a)' };
      const offenders = [];
      for (const f of walk(dir)) {
        if (!/\.ts$/.test(f) || f.includes('_shared/')) continue;
        const body = read(f);
        if (body && /Access-Control-Allow-Origin\s*[:=]\s*['"]\*['"]/i.test(body)) {
          offenders.push(f);
        }
      }
      if (offenders.length > 0) return { passed: false, message: `Wildcard CORS in: ${offenders.slice(0, 3).join(', ')}${offenders.length > 3 ? ` (+${offenders.length - 3} more)` : ''}` };
      return { passed: true, message: 'No wildcard CORS in edge functions' };
    },
  },
  {
    id: 'edge-function-security-doc',
    description: 'Edge function security posture is documented',
    check() {
      const candidates = [
        'docs/security/SECURITY_OVERVIEW.md',
        'docs/architecture/specs/SECURITY_SPEC.md',
        'docs/backend/SECURITY_CHECKLIST.md',
        'docs/deployment/EDGE_FUNCTION_DEPLOYMENT.md',
      ];
      const found = candidates.filter(exists);
      if (found.length === 0) return { passed: false, message: 'No edge-function / security doc found in docs/' };
      return { passed: true, message: `${found.length} security doc(s) present (${found[0]}${found.length > 1 ? ' + ' + (found.length - 1) + ' others' : ''})` };
    },
  },
  {
    id: 'a11y-tests',
    description: 'Portal accessibility test suite present',
    check() {
      const dir = 'apps/portal/src/tests/a11y';
      if (!exists(dir)) return { passed: false, message: 'apps/portal/src/tests/a11y missing' };
      const files = readDir(dir).filter(f => /\.test\.tsx?$/.test(f));
      if (files.length < 4) return { passed: false, message: `Only ${files.length} a11y test files — expected ≥4 (dashboard, forms, route, tables)` };
      return { passed: true, message: `${files.length} a11y test suites present` };
    },
  },
  {
    id: 'lint-ci-gates',
    description: 'Backend + portal lint:ci scripts use --max-warnings=0',
    check() {
      const bp = JSON.parse(read('backend/package.json'));
      const pp = JSON.parse(read('apps/portal/package.json'));
      const bs = bp.scripts && bp.scripts['lint:ci'];
      const ps = pp.scripts && pp.scripts['lint:ci'];
      if (!bs || !/--max-warnings=0/.test(bs)) return { passed: false, message: `backend lint:ci script missing --max-warnings=0 (got: ${bs || '<absent>'})` };
      if (!ps || !/--max-warnings=0/.test(ps)) return { passed: false, message: `portal lint:ci script missing --max-warnings=0 (got: ${ps || '<absent>'})` };
      return { passed: true, message: 'Both lint:ci scripts gated at --max-warnings=0' };
    },
  },
  {
    id: 'god-files-gate-present',
    description: 'God-files CI gate workflow is wired (Q-10 enforcement)',
    check() {
      const wf = read('.github/workflows/code-quality-gates.yml');
      if (!wf) return { passed: false, message: '.github/workflows/code-quality-gates.yml missing' };
      const detector = read('scripts/code-quality-subgates.py');
      if (!detector) return { passed: false, message: 'scripts/code-quality-subgates.py missing' };
      if (!/test_code_quality_subgates\.py/.test(wf) ||
          !/code-quality-subgates\.py god-files/.test(wf)) {
        return { passed: false, message: 'God-file mutation proof or enforcement command is absent from workflow' };
      }
      for (const contract of [
        ['backend services', 200],
        ['backend controllers', 150],
        ['portal source', 300],
        ['Flutter source', 200],
      ]) {
        const [label, limit] = contract;
        if (!detector.includes(`FileClass("${label}"`) || !detector.includes(`, ${limit})`)) {
          return { passed: false, message: `${label} ${limit}-line detector contract is absent` };
        }
      }
      return { passed: true, message: 'God-file mutation proof and centralized 200/150/300/200 enforcement are wired' };
    },
  },
  {
    id: 'unbounded-query-gate',
    description: 'Unbounded findMany CI gate is wired',
    check() {
      const wf = read('.github/workflows/code-quality-gates.yml');
      if (!wf) return { passed: false, message: 'code-quality-gates.yml missing' };
      if (!/unbounded-queries/.test(wf)) return { passed: false, message: 'unbounded-queries job not found' };
      return { passed: true, message: 'Unbounded findMany gate wired' };
    },
  },
  {
    id: 'pre-commit-secret-scan',
    description: 'Husky pre-commit secret scan is installed',
    check() {
      const hook = read('.husky/pre-commit');
      if (!hook) return { passed: false, message: '.husky/pre-commit missing' };
      if (!/SUPABASE_SERVICE_ROLE_KEY|sk_live_|BEGIN .* PRIVATE KEY/.test(hook)) return { passed: false, message: 'pre-commit hook does not scan for known secret patterns' };
      return { passed: true, message: 'Pre-commit secret scan installed' };
    },
  },
];

const OPTIONAL = [
  {
    id: 'observability-doc',
    description: 'Observability/monitoring documentation',
    check() {
      const candidates = ['docs/deployment/MONITORING.md', 'docs/runbooks/observability.md'];
      const found = candidates.filter(exists);
      return { passed: found.length > 0, message: found.length > 0 ? `${found[0]} present` : 'No observability doc found' };
    },
  },
  {
    id: 'release-runbook',
    description: 'Current release and deployment runbooks are present',
    check() {
      const files = ['docs/ops/RELEASE_PROCESS.md', 'docs/deployment/DEPLOYMENT_GUIDE.md'];
      const missing = files.filter((file) => !exists(file));
      return {
        passed: missing.length === 0,
        message: missing.length === 0
          ? 'Current release and deployment runbooks are present'
          : `Missing current runbook(s): ${missing.join(', ')}`,
      };
    },
  },
];

function run() {
  console.log('\n🔍 Validating deployment checklist...\n');
  console.log('📋 Critical items:');
  const failures = [];
  for (const item of CRITICAL) {
    const r = item.check();
    console.log(`  ${r.passed ? '✅' : '❌'} ${item.description}`);
    console.log(`     ${r.message}`);
    if (!r.passed) failures.push(item.description);
  }
  console.log('\n📝 Optional items:');
  for (const item of OPTIONAL) {
    const r = item.check();
    console.log(`  ${r.passed ? '✅' : 'ℹ️ '} ${item.description}`);
    console.log(`     ${r.message}`);
  }
  console.log(`\n📊 Summary: ${CRITICAL.length - failures.length}/${CRITICAL.length} critical items passed.`);
  if (failures.length > 0) {
    console.log('\n❌ Failed critical items:');
    for (const f of failures) console.log(`   - ${f}`);
    console.log('\n🚫 Deployment blocked. Resolve the above before deploying to production.\n');
    process.exit(1);
  } else {
    console.log('\n✅ Static deployment-configuration subset passed.');
    console.log('🚧 Deployment is not authorized by this script; continue through the canonical release gates, approvals, and exact-artifact verification.\n');
  }
}

run();
