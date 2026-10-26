import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  PRODUCTION_APPLICATION_HOSTS,
  PRODUCTION_SUPABASE_REFS,
} from '../scripts/production-targets.mjs';
import {
  DEBT_CEILING,
  REGISTER,
  applicableKinds,
  findIdentifiers,
  inHostScope,
  inStrongScope,
  scanTrackedTree,
} from './production-identifier-scan.ts';

/**
 * INV-SEC-045: no test or tooling configuration may name the live system
 * without a reviewed reason, and the list of bad defaults may only shrink.
 *
 * Fixtures are built from the registry and from run-time fragments rather than
 * written as literals, so this file is itself clean under the scan it runs.
 */
const REF = PRODUCTION_SUPABASE_REFS[0];
const HOST = PRODUCTION_APPLICATION_HOSTS[0];
const ALL = ['project-ref', 'publishable-key', 'jwt-ref', 'application-host'] as const;

function base64url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function jwtIssuedBy(ref: string): string {
  return [base64url({ alg: 'HS256', typ: 'JWT' }), base64url({ ref, role: 'anon' }), 'c'.repeat(24)].join('.');
}

describe('production identifier detector (INV-SEC-045)', () => {
  it('finds a production project fallback in a test configuration, the original defect shape', () => {
    const config = `VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || 'https://${REF}.supabase.co',`;
    assert.deepEqual(findIdentifiers(config, ALL), ['project-ref']);
  });

  it('finds the live publishable key by digest and a live-issued JWT by its ref claim', () => {
    const key = ['sb_publishable_', 'VEBWzGVt4QLRCbakgtommw', '_', 'nKOsx9F0'].join('');
    assert.deepEqual(findIdentifiers(`SUPABASE_ANON_KEY: ${key}`, ALL), ['publishable-key']);
    assert.deepEqual(findIdentifiers(`KEY=${jwtIssuedBy(REF)}`, ALL), ['jwt-ref']);
  });

  it('does not flag placeholders, another project, or a key of the same shape', () => {
    const lookalike = 'sb_publishable_' + 'a'.repeat(30);
    const text = [`key=${lookalike}`, `jwt=${jwtIssuedBy('someotherproject0000')}`, 'url=https://example.test'].join('\n');
    assert.deepEqual(findIdentifiers(text, ALL), []);
  });

  it('reports only the kinds that apply to the file, so a CORS host is not a test default', () => {
    const text = `origin: https://${HOST}\nref: ${REF}`;
    assert.deepEqual(findIdentifiers(text, ['project-ref', 'publishable-key', 'jwt-ref']), ['project-ref']);
    assert.deepEqual(findIdentifiers(text, ALL), ['application-host', 'project-ref']);
  });

  it('scopes the scan to configuration, not to documentation or evidence', () => {
    assert.equal(inStrongScope('apps/portal/playwright.config.ts'), true);
    assert.equal(inStrongScope('.github/workflows/ci-comprehensive.yml'), true);
    assert.equal(inStrongScope('scripts/security-audit.sh'), true);
    assert.equal(inStrongScope('docs/OWNER_ACTIONS.md'), false);
    assert.equal(inStrongScope('scripts/masterpiece/state.json'), false);
    assert.equal(inStrongScope('pnpm-lock.yaml'), false);
    assert.equal(inHostScope('k6/scenarios/health.js'), true);
    assert.equal(inHostScope('apps/portal/e2e/security.spec.ts'), true);
    assert.equal(inHostScope('supabase/functions/_shared/cors.ts'), false);
    assert.deepEqual(applicableKinds('docs/x.md'), []);
  });

  it('covers backend operator scripts but not backend application source', () => {
    for (const path of ['backend/scripts/fix_role_curl.sh', 'backend/fix_user_roles.mjs', 'backend/verify_signup.ts']) {
      assert.equal(inHostScope(path), true, path);
      assert.deepEqual(applicableKinds(path), ['project-ref', 'publishable-key', 'jwt-ref', 'application-host'], path);
    }
    for (const path of ['backend/src/app-setup.ts', 'backend/prisma/seed.ts', 'backend/test/app.e2e-spec.ts']) {
      assert.equal(inHostScope(path), false, path);
      assert.equal(inStrongScope(path), true, path);
    }
  });
});

describe('repository scan sees a file before it is committed and skips ignored files (INV-SEC-045)', () => {
  function withFixtureRepo(run: (root: string, git: (...args: string[]) => void) => void): void {
    const root = mkdtempSync(join(tmpdir(), 'inv-sec-029-scan-'));
    const git = (...args: string[]): void => {
      execFileSync('git', ['-c', 'user.email=scan@example.test', '-c', 'user.name=scan', ...args], {
        cwd: root,
        stdio: 'ignore',
      });
    };
    try {
      git('init', '-q');
      run(root, git);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }

  it('flags a committed and an untracked tool that name the live project, so a new file is judged before it is committed', () => {
    withFixtureRepo((root, git) => {
      mkdirSync(join(root, 'scripts'));
      writeFileSync(join(root, 'scripts', 'committed.mjs'), `export const target = 'https://${REF}.supabase.co';\n`);
      writeFileSync(join(root, 'scripts', 'clean.mjs'), 'export const target = process.env.TARGET;\n');
      git('add', '.');
      git('commit', '-q', '-m', 'fixture');
      writeFileSync(
        join(root, 'scripts', 'untracked.mjs'),
        `const target = process.env.TARGET || 'https://${REF}.supabase.co';\n`,
      );
      const scan = scanTrackedTree(root);
      assert.equal(scan.listedFiles, 3);
      assert.deepEqual([...scan.hits.keys()].sort(), ['scripts/committed.mjs', 'scripts/untracked.mjs']);
      assert.deepEqual(scan.hits.get('scripts/untracked.mjs'), ['project-ref']);
    });
  });

  it('leaves ignored files alone, so build output and local scratch are not read as tools', () => {
    withFixtureRepo((root, git) => {
      mkdirSync(join(root, 'scripts'));
      writeFileSync(join(root, '.gitignore'), 'scripts/ignored.mjs\n');
      git('add', '.gitignore');
      git('commit', '-q', '-m', 'fixture');
      writeFileSync(join(root, 'scripts', 'ignored.mjs'), `const target = 'https://${REF}.supabase.co';\n`);
      const scan = scanTrackedTree(root);
      assert.equal(scan.listedFiles, 1);
      assert.deepEqual([...scan.hits], []);
    });
  });
});

describe('repository scan against the reviewed register (INV-SEC-045)', () => {
  const scan = scanTrackedTree();
  const byPath = new Map(REGISTER.map((entry) => [entry.path, entry]));

  it('scans a plausible number of tracked files, so an empty walk cannot pass (INV-VERIFY-002)', () => {
    assert.ok(scan.listedFiles >= 3000, `only ${scan.listedFiles} files listed`);
    assert.ok(scan.scannedFiles >= 2000, `only ${scan.scannedFiles} files were in scope`);
  });

  it('has no live identifier in test or tooling configuration outside the reviewed register', () => {
    const unreviewed = [...scan.hits]
      .filter(([path]) => !byPath.has(path))
      .map(([path, kinds]) => `${path} [${kinds.join(', ')}]`);
    assert.deepEqual(
      unreviewed,
      [],
      'These files name a live project or host. Remove the default (take the target from explicit ' +
        'input, or the loopback), or add a reviewed REGISTER entry with a reason.',
    );
  });

  it('keeps every register entry honest: the file exists, names exactly the registered kinds', () => {
    const problems: string[] = [];
    for (const entry of REGISTER) {
      const found = scan.hits.get(entry.path) ?? [];
      const expected = [...entry.kinds].sort();
      if (found.join() !== expected.join()) {
        problems.push(`${entry.path}: registered [${expected.join(', ')}], found [${found.join(', ')}]`);
      }
      assert.ok(entry.reason.length >= 20, `${entry.path} needs a real reason`);
    }
    assert.deepEqual(problems, [], 'Remove or correct stale REGISTER entries.');
  });

  it('holds the count of bad defaults at the reviewed ceiling, so it can only fall', () => {
    const debt = REGISTER.filter((entry) => entry.classification === 'debt').length;
    assert.equal(
      debt,
      DEBT_CEILING,
      debt < DEBT_CEILING
        ? `Debt fell to ${debt}: lower DEBT_CEILING to ${debt} so it cannot grow back.`
        : `Debt rose to ${debt}: a new bad default needs a reviewed reason to raise DEBT_CEILING.`,
    );
  });

  it('keeps the register sorted and free of duplicates so reviews read as diffs', () => {
    const paths = REGISTER.map((entry) => entry.path);
    assert.deepEqual(paths, [...paths].sort());
    assert.equal(new Set(paths).size, paths.length);
  });
});
