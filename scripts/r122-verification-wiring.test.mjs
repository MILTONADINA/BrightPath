import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const gates = readFileSync(new URL('./ci-local-gates.sh', import.meta.url), 'utf8');
const packageManifest = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8')
);
const migrationRunner = readFileSync(
  new URL('./run-migration-regression-gate.sh', import.meta.url),
  'utf8'
);
const financePostgresRunner = readFileSync(
  new URL('./run-r124-finance-postgres-regression.sh', import.meta.url),
  'utf8'
);
const schoolScopePostgresProof = readFileSync(
  new URL(
    '../supabase/migrations/tests/r124_school_authorization_scope.postgres.test.mjs',
    import.meta.url
  ),
  'utf8'
);
const financeWriterBootstrap = readFileSync(
  new URL(
    '../supabase/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql',
    import.meta.url
  ),
  'utf8'
);
const capturedCashPostgresProof = readFileSync(
  new URL(
    '../backend/src/finance/captured-cash-quarantine.postgres.integration.spec.ts',
    import.meta.url
  ),
  'utf8'
);
const financeWriterPostgresProof = readFileSync(
  new URL(
    '../backend/src/finance/finance-writer-callgraph.postgres.integration.spec.ts',
    import.meta.url
  ),
  'utf8'
);
const gitignore = readFileSync(new URL('../.gitignore', import.meta.url), 'utf8');
const androidReleaseBuilder = readFileSync(
  new URL('./build-android-release.sh', import.meta.url),
  'utf8'
);
const loopNodes = readFileSync(new URL('./loop-graph/nodes.mjs', import.meta.url), 'utf8');
const dockerVerificationSkill = readFileSync(
  new URL('../.claude/skills/docker-verify/SKILL.md', import.meta.url),
  'utf8'
);
const verificationBattery = readFileSync(
  new URL('../docs/audit/VERIFICATION.md', import.meta.url),
  'utf8'
);
const backendManifest = JSON.parse(
  readFileSync(new URL('../backend/package.json', import.meta.url), 'utf8')
);
const portalPlaywrightConfig = readFileSync(
  new URL('../apps/portal/playwright.config.ts', import.meta.url),
  'utf8'
);
const portalViteConfig = readFileSync(
  new URL('../apps/portal/vite.config.ts', import.meta.url),
  'utf8'
);
const portalE2EReportVerifier = readFileSync(
  new URL('./verify-portal-security-report.mjs', import.meta.url),
  'utf8'
);
const portalE2EManifest = readFileSync(
  new URL('./portal-e2e-manifest.mjs', import.meta.url),
  'utf8'
);
const controlPlane = readFileSync(
  new URL('./masterpiece/control_plane.py', import.meta.url),
  'utf8'
);
const masterpieceRunner = readFileSync(
  new URL('./masterpiece/run-round.sh', import.meta.url),
  'utf8'
);
const invariantSpec = readFileSync(
  new URL('../docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md', import.meta.url),
  'utf8'
);
const detectorCanaries = JSON.parse(
  readFileSync(new URL('./masterpiece/detector-canaries.json', import.meta.url), 'utf8')
);

test('INV-VERIFY-051 detector provenance and sensitivity proofs are runner-wired', () => {
  assert.match(invariantSpec, /### INV-VERIFY-051[\s\S]*?gate `\[48\]`/);
  assert.match(gates, /INV-VERIFY-049\/INV-VERIFY-050\/INV-VERIFY-051/);
  assert.match(
    gates,
    /PYTHONDONTWRITEBYTECODE=1 python3 -m unittest \\\s+scripts\/masterpiece\/test_control_plane\.py \\\s+>"\$_bg_dir\/out" 2>&1 &/
  );
  assert.match(
    gates,
    /node_test_floor 'masterpiece frozen-runner mutation proof' scripts\/masterpiece\/run-round\.test\.mjs 54/
  );
  assert.match(masterpieceRunner, /run-detector-calibration/);
  assert.match(masterpieceRunner, /run-detector-task/);
  assert.match(controlPlane, /DETECTOR_MODEL = "claude-opus-5"/);
  assert.match(controlPlane, /def _validate_detector_event_stream\(/);
  assert.equal(detectorCanaries.kind, 'MASTERPIECE_DETECTOR_CANARY_PLAN');
  const perAngle = new Map();
  for (const canary of detectorCanaries.cases) {
    perAngle.set(canary.angle_id, (perAngle.get(canary.angle_id) ?? 0) + 1);
    assert.notEqual(canary.expected_evidence, canary.negative_evidence);
  }
  assert.deepEqual(
    [...perAngle.keys()],
    Array.from({ length: 10 }, (_, i) => `c${i + 1}`)
  );
  assert.ok([...perAngle.values()].every((count) => count >= 2));
});

test('the local mirror cannot generate ignored Python bytecode before its source audit', () => {
  const exportIndex = gates.indexOf('export PYTHONDONTWRITEBYTECODE=1');
  const firstPythonIndex = gates.search(/\bpython3\b/);

  assert.notEqual(exportIndex, -1, 'Python bytecode suppression is missing');
  assert.notEqual(firstPythonIndex, -1, 'the local mirror has no Python gate');
  assert.ok(
    exportIndex < firstPythonIndex,
    'bytecode suppression must be exported before the first Python child'
  );
});

test('the real generated Dart SDK routing suite is executed with a pass floor', () => {
  assert.match(gates, /SDK_CONTRACT_SUITE=test\/generated_contract_routing_test\.dart/);
  assert.match(gates, /dart test "\$SDK_CONTRACT_SUITE"/);
  assert.match(gates, /"\$SDK_CONTRACT_PASSES" -lt 5/);
});

test('each mutation-stub absence root has its own nonzero corpus floor', () => {
  for (const [label, count, floor] of [
    ['backend/src', 'MUT_BACKEND', '3000'],
    ['apps/portal/src', 'MUT_PORTAL', '4000'],
    ['apps/flutter/lib', 'MUT_FLUTTER', '300'],
    ['supabase/functions', 'MUT_EDGE', '350'],
  ]) {
    assert.match(
      gates,
      new RegExp(
        `require_files "mutation-stub scan \\(${label.replace('/', '\\/')}\\)" "\\$${count}" ${floor} \\|\\| MUT_CORPUS_OK=0`
      )
    );
  }
  assert.match(gates, /if \[ "\$MUT_CORPUS_OK" -ne 1 \]; then/);
});

test('the mutation-stub scan covers both always-true and always-false guards', () => {
  assert.ok(gates.includes('if[[:space:]]*\\([[:space:]]*true[[:space:]]*\\)'));
  assert.ok(gates.includes('if[[:space:]]*\\([[:space:]]*false'));
  assert.ok(gates.includes('&&[[:space:]]*false\\b'));
});

test('the vendored baseline checker exercises its deny path before the live comparison', () => {
  assert.match(
    gates,
    /node scripts\/check-vendored-baseline-freshness\.mjs --selftest && node scripts\/check-vendored-baseline-freshness\.mjs/
  );
});

test('canonical backend dependency binding remains a required local gate', () => {
  assert.match(
    gates,
    /node_test_floor 'canonical backend dependency binding' scripts\/canonical-backend-verification-deps\.test\.mjs 10/
  );
  assert.match(gates, /\[ \$\? -ne 0 \] && fail=1/);
});

test('the legacy quick verification entry point has a fail-closed proof floor', () => {
  assert.match(
    gates,
    /node_test_floor 'quick verification fail-closed compatibility' scripts\/quick-verify\.test\.mjs 3/
  );
});

test('the local edge suite fails closed when Deno is unavailable', () => {
  assert.doesNotMatch(gates, /SKIP: deno not installed locally/);
  assert.match(gates, /FAIL: deno is not installed — the edge suite cannot run/);
});

test('R122 and operational Supabase wiring proofs are non-vacuous required gates', () => {
  assert.match(
    gates,
    /node_test_floor 'R122 verification wiring' scripts\/r122-verification-wiring\.test\.mjs 58/
  );
  assert.match(
    gates,
    /node_test_floor 'operational Supabase error handling' scripts\/operational-supabase-errors\.test\.mjs 3/
  );
});

test('the portal mirror shards isolated Vitest runs and aggregates every shard', () => {
  assert.match(gates, /PORTAL_SHARDS=3/);
  assert.match(gates, /--shard="\$PORTAL_SHARD_INDEX\/\$PORTAL_SHARDS"/);
  assert.match(gates, /PORTAL_PASSED=\$\(\(PORTAL_PASSED \+ PORTAL_SHARD_PASSED\)\)/);
  assert.match(gates, /PORTAL_TEST_STATUS=\$PORTAL_SHARD_STATUS/);
  assert.match(gates, /across \$PORTAL_SHARDS isolated shards/);
});

test('the tracked hook is installed through a worktree-portable hooks path', () => {
  assert.equal(packageManifest.scripts.prepare, 'node .husky/install-hooks.mjs');
  assert.match(gates, /HOOKS_DIR" != "\.husky"/);
});

// INV-VERIFY-018 on a deployment build. Since 2026-11-25 the root `prepare` was
// the bare `git config core.hooksPath .husky`. A Vercel build installs from an
// exported tree (`.vercelignore` removes `.git/`), so that command exited 128
// and every portal and marketing build died inside `pnpm install`. The fixtures
// below run the manifest's REAL `prepare` string through a shell, the way a
// package manager does, so reverting the manifest or the installer fails here.
const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const hookInstaller = '.husky/install-hooks.mjs';

function hookFixture(parent) {
  const root = mkdtempSync(join(parent ?? realpathSync(tmpdir()), 'brightpath-prepare-'));
  mkdirSync(join(root, '.husky'));
  cpSync(join(repoRoot, hookInstaller), join(root, hookInstaller));
  cpSync(join(repoRoot, '.husky/pre-commit'), join(root, '.husky/pre-commit'));
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ private: true, type: 'module', scripts: packageManifest.scripts })
  );
  return root;
}

function fixtureGit(cwd, ...args) {
  return spawnSync(
    'git',
    ['-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', ...args],
    { cwd, encoding: 'utf8' }
  );
}

function runPrepare(cwd) {
  return spawnSync(packageManifest.scripts.prepare, { cwd, shell: true, encoding: 'utf8' });
}

function hooksPath(cwd) {
  return fixtureGit(cwd, 'config', '--get', 'core.hooksPath');
}

test('prepare is a successful no-op in an exported tree with no .git', () => {
  const root = hookFixture();
  const result = runPrepare(root);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /git hooks: skipped, .* has no \.git entry/);
  assert.equal(existsSync(join(root, '.git')), false);
});

// Vercel deletes the files `.vercelignore` matches but keeps the directories, so
// its build tree has a `.git/` folder with no HEAD, config or objects. An
// existence check alone treated that as a checkout (deployment
// dpl_Cqy8RMbU5Vi1jKo9iieT6R9iV73C failed in `git config`). The export here is
// nested in a real repository so any Git call that climbs would be caught too.
test('prepare is a successful no-op in a deployment export with an emptied .git folder', () => {
  const outer = mkdtempSync(join(realpathSync(tmpdir()), 'brightpath-outer-'));
  assert.equal(fixtureGit(outer, 'init', '-q').status, 0);
  const root = hookFixture(outer);
  for (const dir of ['.git/refs/heads', '.git/objects/info', '.git/hooks']) {
    mkdirSync(join(root, dir), { recursive: true });
  }
  const result = runPrepare(root);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /git hooks: skipped, .*\.git has no HEAD/);
  assert.equal(existsSync(join(root, '.git/HEAD')), false);
  assert.notEqual(hooksPath(outer).status, 0, 'outer repository hook path must stay unset');
});

test('prepare binds a real checkout to the tracked .husky hook path', () => {
  const root = hookFixture();
  assert.equal(fixtureGit(root, 'init', '-q').status, 0);
  assert.notEqual(hooksPath(root).status, 0, 'fixture must start with no hook path');
  const result = runPrepare(root);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /git hooks: core\.hooksPath=\.husky/);
  assert.equal(hooksPath(root).stdout.trim(), '.husky');
});

test('prepare binds the hook path from a linked worktree whose .git is a file', () => {
  const root = hookFixture();
  assert.equal(fixtureGit(root, 'init', '-q').status, 0);
  assert.equal(fixtureGit(root, 'add', '-A').status, 0);
  const commit = fixtureGit(root, '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'fixture');
  assert.equal(commit.status, 0, commit.stderr);
  const linked = `${root}-linked`;
  const added = fixtureGit(root, 'worktree', 'add', '-q', linked);
  assert.equal(added.status, 0, added.stderr);
  const result = runPrepare(linked);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(hooksPath(linked).stdout.trim(), '.husky');
  assert.equal(hooksPath(root).stdout.trim(), '.husky');
});

test('prepare never rewrites the hook path of a repository that merely contains an export', () => {
  const outer = mkdtempSync(join(realpathSync(tmpdir()), 'brightpath-outer-'));
  assert.equal(fixtureGit(outer, 'init', '-q').status, 0);
  const result = runPrepare(hookFixture(outer));
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /git hooks: skipped/);
  assert.notEqual(hooksPath(outer).status, 0, 'outer repository hook path must stay unset');
});

test('prepare fails closed when a real checkout cannot record the hook path', () => {
  const root = hookFixture();
  assert.equal(fixtureGit(root, 'init', '-q').status, 0);
  // A held config lock makes `git config` fail for any user, root included.
  writeFileSync(join(root, '.git/config.lock'), '');
  const result = runPrepare(root);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /git hooks: FAIL: could not set core\.hooksPath/);
  assert.notEqual(hooksPath(root).status, 0);
});

test('the deployment ignore file cannot remove the install-time hook installer', () => {
  // `.vercelignore` drops every `scripts/` directory from the build tree, so the
  // installer must live outside it or `pnpm install` fails on a missing module.
  const ignored = spawnSync(
    'git',
    [
      'ls-files',
      '-ci',
      '--exclude-from=.vercelignore',
      '--',
      hookInstaller,
      'package.json',
      'pnpm-lock.yaml',
      'pnpm-workspace.yaml',
    ],
    { cwd: repoRoot, encoding: 'utf8' }
  );
  assert.equal(ignored.status, 0, ignored.stderr);
  assert.equal(ignored.stdout, '');
  const tracked = spawnSync('git', ['ls-files', '--', hookInstaller], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
  assert.equal(tracked.stdout.trim(), hookInstaller);
});

// Vercel deletes every `.vercelignore` match from the clone BEFORE it installs
// or builds. Until 2026-12-11 that file carried a bare `scripts/` rule and the
// test-source globs, so the tree Vercel built was not the tree CI verified: the
// portal build command's first word (`bash scripts/portal-typecheck-ratchet.sh`)
// named a file that no longer existed, and the ratchet's exact source-membership
// programs had lost src/tests/, e2e/ and every *.test.ts(x). Markdown is exempt:
// no build command or compiler reads it.
function gitPaths(...args) {
  // The tracked inventory is several megabytes; the 1 MiB default truncates it.
  const result = spawnSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
  assert.equal(result.status, 0, result.stderr || String(result.error));
  return result.stdout.split('\n').filter(Boolean);
}

function removedFromVercelBuildTree(...pathspecs) {
  return gitPaths('ls-files', '-ci', '--exclude-from=.vercelignore', '--', ...pathspecs).filter(
    (path) => !path.endsWith('.md')
  );
}

function readJson(path) {
  return JSON.parse(readFileSync(join(repoRoot, path), 'utf8'));
}

const SCRIPT_REFERENCE =
  /(?:^|[\s"'=])((?:\.\.?\/)*[\w@.-]+(?:\/[\w@.-]+)+\.(?:sh|mjs|cjs|js|py))(?=$|[\s"'&;|)])/g;

function vercelBuildScripts() {
  // [directory the command runs in, command text]
  const commands = [];
  for (const config of [
    'vercel.json',
    'apps/portal/vercel.json',
    'apps/marketing/vercel.json',
    'backend/vercel.json',
  ]) {
    const { installCommand = '', buildCommand = '' } = readJson(config);
    const directory = config.includes('/') ? config.slice(0, config.lastIndexOf('/')) : '.';
    commands.push([directory, installCommand], [directory, buildCommand]);
  }
  for (const directory of ['apps/portal', 'apps/marketing', 'backend', 'packages/shared']) {
    const { scripts = {} } = readJson(`${directory}/package.json`);
    for (const name of ['prebuild', 'build', 'postbuild', 'typecheck', 'postinstall']) {
      commands.push([directory, scripts[name] ?? '']);
    }
  }
  commands.push(['.', packageManifest.scripts.prepare]);
  const tracked = new Set(gitPaths('ls-files'));
  const referenced = new Set();
  for (const [directory, command] of commands) {
    for (const [, reference] of command.matchAll(SCRIPT_REFERENCE)) {
      const path = join(directory, reference).split('\\').join('/');
      if (tracked.has(path)) referenced.add(path);
    }
  }
  return [...referenced].sort();
}

test('the deployment ignore file cannot remove a script a Vercel build command runs', () => {
  const referenced = vercelBuildScripts();
  for (const required of [
    '.husky/install-hooks.mjs',
    'backend/scripts/hosted-release-root.mjs',
    'backend/scripts/verify-build-artifact.js',
    'scripts/portal-production-build.mjs',
    'scripts/portal-typecheck-ratchet.sh',
  ]) {
    assert.ok(referenced.includes(required), `build-command discovery lost ${required}`);
  }
  assert.deepEqual(removedFromVercelBuildTree(...referenced), []);
  // A referenced script reads its siblings (the ratchet runs three helpers from
  // scripts/), so the whole directory that holds it must survive, not one file.
  const directories = [...new Set(referenced.map((path) => path.slice(0, path.lastIndexOf('/'))))];
  assert.deepEqual(removedFromVercelBuildTree(...directories), []);
});

test('the deployment ignore file cannot remove sources from a surface the builds compile', () => {
  for (const surface of [
    'apps/portal/src',
    'apps/portal/e2e',
    'apps/marketing/src',
    'packages/shared/src',
    'supabase/functions',
  ]) {
    assert.ok(gitPaths('ls-files', '--', surface).length > 0, `${surface} has no tracked files`);
    assert.deepEqual(removedFromVercelBuildTree(surface), [], `${surface} loses files on Vercel`);
  }
});

test('the hook gate validates the executable mode stored in Git', () => {
  assert.match(gates, /git ls-files -s -- \.husky\/pre-commit/);
  assert.match(gates, /HOOK_INDEX_MODE" != "100755"/);
});

test('the dangerous-bash proof floor is ratcheted to the complete suite', () => {
  // Re-targeted 2026-12-18 (INV-VERIFY-223): the hand-rolled block became a node_test_floor call.
  assert.match(gates, /node_test_floor 'dangerous-bash regression tests' \.claude\/hooks\/guard-dangerous-bash\.test\.mjs 275\n\[ \$\? -ne 0 \] && fail=1/);
});

test('all post-edit hooks prove checkout resolution outside the root cwd', () => {
  assert.match(
    gates,
    /node_test_floor 'post-edit checkout-path regression suite' \.claude\/hooks\/checkout-path\.test\.mjs 5/
  );
});

test('every current migration semantic suite is pinned at the current file and test floors', () => {
  const files = readdirSync(new URL('../supabase/migrations/tests/', import.meta.url)).filter(
    (name) => name.endsWith('.test.mjs')
  );
  // Batch 79 (2026-12-17): operator step-up v4 and control-plane pending elevations add two suites; the
  // floors are the measured counts on the merged head (199 files, 1304 portable tests, 0 skipped).
  assert.equal(files.length, 199);
  assert.match(migrationRunner, /MINIMUM_MIGRATION_FILES=199/);
  assert.match(migrationRunner, /MINIMUM_PORTABLE_MIGRATION_TESTS=1304/);
  assert.match(migrationRunner, /MINIMUM_R124_FINANCE_PGLITE_TESTS=46/);
  assert.match(migrationRunner, /MINIMUM_R124_SCHOOL_SCOPE_PGLITE_TESTS=5/);
  assert.match(migrationRunner, /MINIMUM_MIGRATION_TESTS=1355/);
  assert.equal(files.length, 199);
  assert.match(migrationRunner, /MINIMUM_MIGRATION_FILES=199/);
  assert.match(migrationRunner, /MINIMUM_PORTABLE_MIGRATION_TESTS=1304/);
  assert.match(migrationRunner, /MINIMUM_R124_FINANCE_PGLITE_TESTS=46/);
  assert.match(migrationRunner, /MINIMUM_R124_SCHOOL_SCOPE_PGLITE_TESTS=5/);
  assert.match(migrationRunner, /MINIMUM_MIGRATION_TESTS=1355/);
  assert.match(
    migrationRunner,
    /node --test --test-concurrency=2 --test-reporter=tap "\$\{portable_migration_files\[@\]\}"/
  );
  for (const file of files) {
    assert.ok(
      migrationRunner.includes(`supabase/migrations/tests/${file}`),
      `${file} is not pinned by the migration runner`
    );
  }
});

test('the R124 finance PGlite and PostgreSQL proofs have independent non-vacuous floors', () => {
  assert.match(
    migrationRunner,
    /R124_FINANCE_PGLITE_FILE="supabase\/migrations\/tests\/r124_finance_relation_coherence\.test\.mjs"/
  );
  assert.match(migrationRunner, /run-r124-finance-postgres-regression\.sh --selftest/);
  assert.match(
    migrationRunner,
    /postgres_output=\$\(bash scripts\/run-r124-finance-postgres-regression\.sh 2>&1\)/
  );
  assert.match(migrationRunner, /r124_pglite_skipped/);
  assert.match(migrationRunner, /r124_pglite_todo/);
});

test('the real PostgreSQL proof self-provisions version 17 and destroys its exact container', () => {
  assert.match(financePostgresRunner, /POSTGRES_IMAGE="postgres:17-alpine"/);
  assert.match(financePostgresRunner, /docker info/);
  assert.match(financePostgresRunner, /docker run --detach --rm/);
  assert.match(financePostgresRunner, /--publish 127\.0\.0\.1::5432/);
  assert.match(financePostgresRunner, /R124_POSTGRES_URL="\$POSTGRES_URL"/);
  assert.match(financePostgresRunner, /POSTGRES_TEST_FLOOR=1/);
  assert.match(
    financePostgresRunner,
    /JEST_TEST_FILE="src\/finance\/captured-cash-quarantine\.postgres\.integration\.spec\.ts"/
  );
  assert.match(financePostgresRunner, /JEST_TEST_FLOOR=11/);
  assert.match(financePostgresRunner, /--runTestsByPath "\$JEST_TEST_FILE"/);
  assert.match(financePostgresRunner, /require_jest_floor/);
  assert.match(
    capturedCashPostgresProof,
    /import \{ reverseCapturedFeeAllocations \} from '\.\/captured-cash-quarantine\.helper'/
  );
  assert.match(capturedCashPostgresProof, /reverseCapturedFeeAllocations\(tx, \{/);
  assert.doesNotMatch(capturedCashPostgresProof, /jest\.mock\(/);
  assert.match(financePostgresRunner, /trap 'cleanup "\$\?"' EXIT/);
  assert.match(financePostgresRunner, /docker rm --force "\$CONTAINER_NAME"/);
  assert.doesNotMatch(financePostgresRunner, /SKIP:/);
});

test('the guarded-history proofs run on an isolated whole-chain PostgreSQL database under an exact floor (INV-TENANCY-030)', () => {
  assert.match(
    financePostgresRunner,
    /GUARDED_HISTORY_POSTGRES_DATABASE="brightpath_guarded_history_proof"/
  );
  for (const spec of [
    'src/academic-publication/grade-history-guard.postgres.integration.spec.ts',
    'src/academic/research-history-guard.postgres.integration.spec.ts',
    'src/finance/payout-history-guard.postgres.integration.spec.ts',
    'src/integrations/provider-callback-history-guard.postgres.integration.spec.ts',
    'src/queues/webhook-outbox-history-guard.postgres.integration.spec.ts',
    'src/common/history-no-truncate-guard.postgres.integration.spec.ts',
    'src/sync/native-offline-receipt-history-guard.postgres.integration.spec.ts',
    'src/communication/outbox/comm-outbox-worker-death.postgres.integration.spec.ts',
    'src/university/university-thesis-read.postgres.integration.spec.ts',
  ]) {
    assert.ok(
      financePostgresRunner.includes(`"${spec}"`),
      `${spec} is not run by the PostgreSQL runner`
    );
  }
  assert.match(financePostgresRunner, /GUARDED_HISTORY_JEST_TEST_FLOOR=\d+/);
  assert.match(
    financePostgresRunner,
    /-T "\$WRITER_POSTGRES_DATABASE" \\\n\s+"\$GUARDED_HISTORY_POSTGRES_DATABASE"/
  );
  assert.match(
    financePostgresRunner,
    /BP_GUARDED_HISTORY_POSTGRES_URL="\$GUARDED_HISTORY_POSTGRES_URL"/
  );
  assert.match(
    financePostgresRunner,
    /--runTestsByPath "\$\{GUARDED_HISTORY_JEST_TEST_FILES\[@\]\}"/
  );
  assert.match(
    financePostgresRunner,
    /require_jest_floor \\\n {4}"guarded-history PostgreSQL proof/
  );
});

test('the school authorization topology has an isolated exact-migration PostgreSQL floor', () => {
  assert.match(
    migrationRunner,
    /R124_SCHOOL_SCOPE_POSTGRES_FILE="supabase\/migrations\/tests\/r124_school_authorization_scope\.postgres\.test\.mjs"/
  );
  assert.match(
    financePostgresRunner,
    /SCHOOL_SCOPE_POSTGRES_DATABASE="brightpath_r124_school_scope_proof"/
  );
  assert.match(
    financePostgresRunner,
    /SCHOOL_SCOPE_POSTGRES_TEST_FILE="supabase\/migrations\/tests\/r124_school_authorization_scope\.postgres\.test\.mjs"/
  );
  assert.match(financePostgresRunner, /SCHOOL_SCOPE_POSTGRES_TEST_FLOOR=9/);
  assert.match(financePostgresRunner, /createdb[\s\S]*"\$SCHOOL_SCOPE_POSTGRES_DATABASE"/);
  assert.match(
    financePostgresRunner,
    /R124_SCHOOL_SCOPE_POSTGRES_URL="\$SCHOOL_SCOPE_POSTGRES_URL"/
  );
  assert.match(schoolScopePostgresProof, /20260904210000_school_authorization_scope\.sql/);
  assert.match(schoolScopePostgresProof, /SHOW server_version_num/);
  assert.match(schoolScopePostgresProof, /expectDeferredRejection/);
  assert.match(schoolScopePostgresProof, /several schools share one organization/);
  assert.match(schoolScopePostgresProof, /FROM PUBLIC,\\s\*anon,\\s\*authenticated/);
  assert.match(schoolScopePostgresProof, /has_function_privilege/);
  assert.doesNotMatch(schoolScopePostgresProof, /(?:test|describe)\.skip|SKIP:/);
});

test('the transport custody migration has a portable PGlite floor and an isolated real-PostgreSQL concurrency proof', () => {
  // The two-session interleaving cannot run on single-connection PGlite, so the
  // real-PostgreSQL file is excluded from the portable list and pinned by the
  // PostgreSQL runner with its own database and floor.
  assert.match(
    migrationRunner,
    /BPA_TRANSPORT_POSTGRES_FILE="supabase\/migrations\/tests\/bpa_transport\.postgres\.test\.mjs"/
  );
  assert.match(migrationRunner, /"\$BPA_TRANSPORT_POSTGRES_FILE"\) ;;/);
  assert.ok(migrationRunner.includes('supabase/migrations/tests/bpa_transport.test.mjs'));
  assert.match(
    financePostgresRunner,
    /BPA_TRANSPORT_POSTGRES_DATABASE="brightpath_bpa_transport_proof"/
  );
  assert.match(
    financePostgresRunner,
    /BPA_TRANSPORT_POSTGRES_TEST_FILE="supabase\/migrations\/tests\/bpa_transport\.postgres\.test\.mjs"/
  );
  assert.match(financePostgresRunner, /BPA_TRANSPORT_POSTGRES_TEST_FLOOR=17/);
  assert.match(financePostgresRunner, /createdb[\s\S]*"\$BPA_TRANSPORT_POSTGRES_DATABASE"/);
  assert.match(financePostgresRunner, /BPA_TRANSPORT_POSTGRES_URL="\$BPA_TRANSPORT_POSTGRES_URL"/);
  const proof = readFileSync(
    new URL('../supabase/migrations/tests/bpa_transport.postgres.test.mjs', import.meta.url),
    'utf8'
  );
  assert.match(proof, /20261020000100_bpa_transport\.sql/);
  assert.match(proof, /SET ROLE service_role/);
  assert.match(proof, /wait_event_type/);
  assert.match(proof, /ON CONFLICT \("tenant_id", "vehicle_id", "kind"\) DO UPDATE/);
  assert.match(proof, /TRUNCATE TABLE public\.\$\{table\} CASCADE/);
  assert.doesNotMatch(proof, /(?:test|describe)\.skip|SKIP:/);
});

test('the invitation re-issue PostgreSQL proof is floored by its owning runner (INV-CONC-039)', () => {
  assert.match(
    financePostgresRunner,
    /INVITATION_REISSUE_POSTGRES_DATABASE="brightpath_invitation_reissue_proof"/
  );
  assert.match(
    financePostgresRunner,
    /INVITATION_REISSUE_JEST_TEST_FILE="src\/onboarding\/onboarding-invitation-reissue\.postgres\.integration\.spec\.ts"/
  );
  assert.match(financePostgresRunner, /INVITATION_REISSUE_JEST_TEST_FLOOR=1\b/);
  assert.match(financePostgresRunner, /"backend\/\$INVITATION_REISSUE_JEST_TEST_FILE"/);
  assert.match(financePostgresRunner, /createdb[\s\S]*"\$INVITATION_REISSUE_POSTGRES_DATABASE"/);
  assert.match(
    financePostgresRunner,
    /BP_INVITATION_REISSUE_POSTGRES_URL="\$INVITATION_REISSUE_POSTGRES_URL"/
  );
  assert.match(
    financePostgresRunner,
    /require_jest_floor \\\s*\n\s*"invitation re-issue PostgreSQL proof \(INV-CONC-039\)"/
  );
  assert.match(financePostgresRunner, /invitation re-issue Jest floor rejected a complete suite/);
  const proof = readFileSync(
    new URL(
      '../backend/src/onboarding/onboarding-invitation-reissue.postgres.integration.spec.ts',
      import.meta.url
    ),
    'utf8'
  );
  assert.match(proof, /20261108121000_expire_legacy_pending_invitation_tokens\.sql/);
  assert.doesNotMatch(proof, /(?:test|describe|it)\.skip|(?:test|describe|it)\.only|SKIP:/);
});

test('the ledger headroom PostgreSQL proof is floored by its owning runner on the writer database (G4.4)', () => {
  assert.match(
    financePostgresRunner,
    /LEDGER_HEADROOM_JEST_TEST_FILE="src\/finance-collection\/ledger\/ledger-headroom\.postgres\.integration\.spec\.ts"/
  );
  assert.match(financePostgresRunner, /LEDGER_HEADROOM_JEST_TEST_FLOOR=8\b/);
  assert.match(financePostgresRunner, /"backend\/\$LEDGER_HEADROOM_JEST_TEST_FILE"/);
  assert.match(
    financePostgresRunner,
    /R124_WRITER_POSTGRES_URL="\$WRITER_POSTGRES_URL"[\s\S]*--runTestsByPath "\$LEDGER_HEADROOM_JEST_TEST_FILE"/
  );
  assert.match(
    financePostgresRunner,
    /require_jest_floor \\\s*\n\s*"ledger headroom PostgreSQL proof \(G4\.4\)"/
  );
  assert.match(financePostgresRunner, /ledger headroom Jest floor rejected a complete suite/);
  const proof = readFileSync(
    new URL(
      '../backend/src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts',
      import.meta.url
    ),
    'utf8'
  );
  assert.match(proof, /brightpath_r124_lock_/);
  assert.doesNotMatch(proof, /(?:test|describe|it)\.skip|(?:test|describe|it)\.only|SKIP:/);
});

test('the settlement custody-holder PostgreSQL proof is floored by gate 17 on its own owned database (INV-MONEY-371)', () => {
  assert.match(financePostgresRunner, /SETTLEMENT_CUSTODY_POSTGRES_DATABASE="bp_job_sec119_proof"/);
  assert.match(
    financePostgresRunner,
    /SETTLEMENT_CUSTODY_JEST_TEST_FILE="src\/finance-adjustments\/finance-settlement-custody-holder\.postgres\.integration\.spec\.ts"/
  );
  assert.match(financePostgresRunner, /SETTLEMENT_CUSTODY_JEST_TEST_FLOOR=19\b/);
  assert.match(financePostgresRunner, /"backend\/\$SETTLEMENT_CUSTODY_JEST_TEST_FILE"/);
  assert.match(
    financePostgresRunner,
    /-T "\$WRITER_POSTGRES_DATABASE" \\\n\s+"\$SETTLEMENT_CUSTODY_POSTGRES_DATABASE"/
  );
  assert.match(
    financePostgresRunner,
    /SEC119_POSTGRES_URL="\$SETTLEMENT_CUSTODY_POSTGRES_URL" \\\n\s+DATABASE_URL="\$SETTLEMENT_CUSTODY_POSTGRES_URL" \\\n\s+DIRECT_URL="\$SETTLEMENT_CUSTODY_POSTGRES_URL"/
  );
  assert.match(
    financePostgresRunner,
    /^ {4}--runTestsByPath "\$SETTLEMENT_CUSTODY_JEST_TEST_FILE" \\$/m
  );
  assert.match(
    financePostgresRunner,
    /require_jest_floor \\\s*\n\s*"settlement custody-holder PostgreSQL proof \(INV-MONEY-371\)"/
  );
  const proof = readFileSync(
    new URL(
      '../backend/src/finance-adjustments/finance-settlement-custody-holder.postgres.integration.spec.ts',
      import.meta.url
    ),
    'utf8'
  );
  assert.match(proof, /SEC-119 PostgreSQL harness admission/);
  assert.doesNotMatch(proof, /(?:test|describe|it)\.(?:skip|only|todo)|SKIP:/);
  const clause = invariantSpec.match(/### INV-MONEY-371 [\s\S]*?(?=\n### )/)?.[0] ?? '';
  const enforcedBy = clause.slice(clause.indexOf('**Enforced by:**'));
  assert.match(enforcedBy, /finance-settlement-custody-holder\.postgres\.integration\.spec\.ts/);
  assert.match(enforcedBy, /unit admission test/);
  assert.match(enforcedBy, /gate `\[17\]`/);
  assert.match(enforcedBy, /run-r124-finance-postgres-regression\.sh/);
});

test('SEC-102 attendance audit-chain contention runs in gate 17 with whole-chain PostgreSQL and mandatory floors', () => {
  const runner = readFileSync(new URL('./run-pg-effect-fences.mjs', import.meta.url), 'utf8');
  const proof = readFileSync(
    new URL(
      '../backend/src/attendance/attendance-audit-chain.postgres.integration.spec.ts',
      import.meta.url
    ),
    'utf8'
  );
  assert.match(gates, /MIGRATION_GATE_OUT=\$\(bash scripts\/run-migration-regression-gate\.sh/);
  assert.match(migrationRunner, /bash scripts\/run-r124-finance-postgres-regression\.sh/);
  assert.match(financePostgresRunner, /if ! node scripts\/run-pg-effect-fences\.mjs; then/);
  assert.match(
    runner,
    /const attendanceFile = 'src\/attendance\/attendance-audit-chain\.postgres\.integration\.spec\.ts'/
  );
  assert.match(runner, /const attendanceFloor = 2;/);
  assert.match(runner, /const floor = 14;/);
  assert.match(runner, /\[testFile, attendanceFile\]/);
  assert.match(runner, /\.\.\.testFiles,/);
  assert.match(
    runner,
    /attendanceRegression \? attendanceFloor : ledgerRegression \? ledgerFloor : floor/
  );
  assert.match(runner, /postgres:17-alpine/);
  assert.match(runner, /\.filter\(\(path\) => path\.endsWith\('\.sql'\)\)/);
  assert.match(runner, /await replayChain\(container, database, ddl\)/);
  assert.match(runner, /'--volumes', container/);
  assert.match(proof, /runAttendanceSerializableTransaction\(db, async \(tx\)/);
  assert.match(proof, /await bothSnapshots\.ready/);
  assert.match(proof, /return writeCommit\(db, tx,/);
  assert.match(proof, /verifyTenantChain\(firstDb, ids\.tenant, 1n, 2n\)/);
  assert.doesNotMatch(proof, /jest\.mock\(|(?:it|test|describe)\.(?:skip|only)\(/);
});

test('the full-schema PostgreSQL proof executes every high-risk production finance writer with an exact floor', () => {
  assert.match(
    financePostgresRunner,
    /WRITER_POSTGRES_DATABASE="brightpath_r124_lock_writer_proof"/
  );
  assert.match(financePostgresRunner, /WRITER_JEST_TEST_FLOOR=21/);
  assert.match(
    financePostgresRunner,
    /WRITER_JEST_TEST_FILE="src\/finance\/finance-writer-callgraph\.postgres\.integration\.spec\.ts"/
  );
  for (const input of [
    'supabase/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql',
    'WRITER_MIGRATION_DIR="supabase/migrations"',
    '"${WRITER_CHAIN_FILES[@]}"',
  ]) {
    assert.ok(financePostgresRunner.includes(input), `${input} is not replayed`);
  }
  assert.match(financePostgresRunner, /< "\$WRITER_SUPABASE_IDENTITIES_FIXTURE"/);
  assert.match(financeWriterBootstrap, /ALTER ROLE service_role BYPASSRLS/);
  assert.match(financeWriterBootstrap, /CREATE SCHEMA auth/);
  assert.match(financePostgresRunner, /WRITER_BALANCE_CONTRACT=/);
  assert.match(financePostgresRunner, /require_plain_balance_contract/);
  assert.match(financePostgresRunner, /--runTestsByPath "\$WRITER_JEST_TEST_FILE"/);
  for (const productionCall of [
    'createManualPayment(',
    'completeReceipt(',
    'writeNonMoneyReceiptStatus(',
    'settlePaymentInstallment(',
    'applyPaymentToInvoiceRun(',
    'applyPaymentAcrossInvoices(',
    'settleFeePaymentInTransaction(',
    'settleSubscriptionPaymentInTransaction(',
    'settleQueriedMpesaPayment(',
    'quarantineProviderConfirmedMpesa(',
    'engine.reconcilePayment(',
    'reverseOverpaymentRefund(',
    'recordManualRefundOnPayment(',
    'applyPaymentUpdate(',
    'reverseRefundAcrossAllocations(',
    'reserveStripeRefundOperation(',
    'persistStripeRefundOperationResult(',
  ]) {
    assert.ok(
      financeWriterPostgresProof.includes(productionCall),
      `${productionCall} is absent from the real PostgreSQL call-graph proof`
    );
  }
  assert.match(financeWriterPostgresProof, /new PrismaClient\(\{/);
  assert.match(financeWriterPostgresProof, /new PrismaPg\(pool/);
  assert.doesNotMatch(financeWriterPostgresProof, /jest\.mock\(/);
});

test('the loop-graph proof floor is ratcheted to its complete suite', () => {
  // Re-targeted 2026-12-18 (INV-VERIFY-223): the hand-rolled block became a node_test_floor call.
  assert.match(gates, /node_test_floor 'loop-graph regression tests' scripts\/loop-graph\/graph\.test\.mjs 27\n\[ \$\? -ne 0 \] && fail=1/);
});

test('clean-checkout Dart gates generate every ignored part before compiling', () => {
  assert.match(gates, /cd packages\/dart-sdk && dart run build_runner build/);
  assert.match(gates, /cd apps\/flutter && dart run build_runner build/);
  assert.doesNotMatch(gates, /build_runner build --delete-conflicting-outputs/);
});

test('every local Flutter consumer regenerates current code first', () => {
  const releaseGeneration = androidReleaseBuilder.indexOf('dart run build_runner build');
  const releaseCompile = androidReleaseBuilder.indexOf('flutter build appbundle');
  assert.ok(releaseGeneration >= 0 && releaseGeneration < releaseCompile);
  assert.match(
    loopNodes,
    /flutter: 'cd apps\/flutter && dart run build_runner build && FLUTTER_SUPPRESS_ANALYTICS=true flutter test'/
  );
  // The adapter delegates commands; the canonical battery owns their ordering.
  assert.match(dockerVerificationSkill, /docs\/audit\/VERIFICATION\.md/);
  const documentedGeneration = verificationBattery.indexOf('dart run build_runner build');
  const documentedTest = verificationBattery.indexOf(
    'FLUTTER_SUPPRESS_ANALYTICS=true flutter test'
  );
  assert.ok(documentedGeneration >= 0 && documentedGeneration < documentedTest);
  assert.match(verificationBattery, /cd packages\/dart-sdk && dart run build_runner build/);
  assert.match(verificationBattery, /cd apps\/flutter && dart run build_runner build/);
});

test('the standalone backend integration suite regenerates Prisma first', () => {
  assert.equal(backendManifest.scripts['pretest:integration'], 'prisma generate');
});

test('the local marketing mirror runs every distinct blocking static check', () => {
  const typecheck = gates.indexOf('pnpm --filter marketing typecheck');
  const lint = gates.indexOf('pnpm --filter marketing lint:ci');
  const build = gates.indexOf('pnpm --filter marketing build');
  const e2e = gates.indexOf('pnpm --filter marketing test:e2e');
  assert.ok(typecheck >= 0, 'marketing typecheck is absent from the local mirror');
  assert.ok(lint >= 0, 'marketing lint:ci is absent from the local mirror');
  assert.ok(build >= 0, 'marketing build is absent from the local mirror');
  assert.ok(e2e >= 0, 'marketing test:e2e is absent from the local mirror');
  assert.ok(typecheck < build && lint < build && build < e2e);
});

function portalSecuritySection(source) {
  const start = source.indexOf('[32] Portal full Chromium E2E');
  const end = source.indexOf('[33] Portal tests', start);
  assert.ok(start >= 0 && end > start, 'portal security gate section is absent');
  return source.slice(start, end);
}

function assertPortalSecurityLane(section) {
  assert.match(
    section,
    /exec playwright test \\\s+apps\/portal\/e2e\/portal-session-custody\.spec\.ts \\\s+--config playwright\.session\.config\.ts --workers=2 --fail-on-flaky-tests/
  );
  const build = section.indexOf('pnpm --filter @brightpath/portal build');
  const browser = section.search(
    /pnpm --filter @brightpath\/portal exec playwright test \\\s+--reporter=json --fail-on-flaky-tests/
  );
  const verifier = section.indexOf('node scripts/verify-portal-security-report.mjs');

  assert.ok(build >= 0, 'security E2E does not build the portal');
  assert.ok(browser > build, 'security E2E must run after its production build');
  assert.ok(verifier > browser, 'JSON result verification must run after Playwright');
  assert.match(section.slice(0, build), /NODE_ENV=production/);
  assert.equal(
    section.match(/NODE_ENV=production/g)?.length,
    2,
    'both the bundle build and Playwright/preview process must be production'
  );
  assert.doesNotMatch(section, /playwright test \\\s+e2e\//);
  assert.match(section, /security-spec-assertions\.check\.ts 9/);
  assert.match(section, /verify-portal-security-report\.test\.mjs 21/);
  assert.match(section, /E2E_SERVE_BUILD=true/);
  assert.match(section, /APP_URL=http:\/\/127\.0\.0\.1:8080/);
  assert.match(section, /API_URL=http:\/\/127\.0\.0\.1:1\/api\/v1/);
  assert.match(section, /E2E_REQUIRE_API=false/);
  assert.match(section, /E2E_REQUIRE_SERVICE_WORKER=false/);
  assert.ok(section.includes('E2E_BACKEND_URL= \\'));
  for (const variable of [
    'E2E_USER_EMAIL',
    'E2E_USER_PASSWORD',
    'E2E_ADMIN_EMAIL',
    'E2E_ADMIN_PASSWORD',
    'E2E_TEACHER_EMAIL',
    'E2E_TEACHER_PASSWORD',
    'E2E_PARENT_EMAIL',
    'E2E_PARENT_PASSWORD',
    'E2E_STUDENT_EMAIL',
    'E2E_STUDENT_PASSWORD',
    'E2E_FINANCE_EMAIL',
    'E2E_FINANCE_PASSWORD',
  ]) {
    assert.ok(section.includes(`${variable}= \\`), `${variable} is not cleared`);
  }
  assert.match(section, /PLAYWRIGHT_JSON_OUTPUT_FILE="\$PORTAL_SECURITY_REPORT"/);
  assert.match(section, /PORTAL_SECURITY_REPORT=\$\(mktemp /);
  assert.match(section, /PORTAL_SECURITY_BUILD_STATUS=\$\?/);
  assert.match(section, /pnpm --filter @brightpath\/portal build 2>&1 &&\s+env -i/);
  assert.match(section, /--config e2e\/fixtures\/selfhost-styles\/vite\.config\.ts/);
  assert.match(section, /if \[ "\$PORTAL_SECURITY_BUILD_STATUS" -ne 0 \]; then/);
  assert.match(section, /PORTAL_SECURITY_STATUS=\$\?/);
  assert.match(section, /PORTAL_SECURITY_VERIFY_STATUS=\$\?/);
  assert.match(
    section,
    /if \[ "\$PORTAL_SECURITY_STATUS" -ne 0 \] \\\s+\|\| \[ "\$PORTAL_SECURITY_VERIFY_STATUS" -ne 0 \]; then/
  );
  assert.match(section, /rm -f -- "\$PORTAL_SECURITY_REPORT"/);
  assert.match(section, /VITE_ENV=production/);
  assert.match(section, /VITE_SENTRY_DSN=/);
  assert.match(section, /VITE_POSTHOG_KEY=/);
}

test('the local portal security lane builds current output before Playwright', () => {
  assertPortalSecurityLane(portalSecuritySection(gates));
});

function assertPortalSecurityMutantRejected(section, label, from, to) {
  assert.ok(section.includes(from), `${label} mutation target is absent`);
  assert.throws(
    () => assertPortalSecurityLane(section.replace(from, to)),
    undefined,
    `${label} should make the wiring proof fail`
  );
}

test('portal security wiring proof rejects build and process-status mutations', () => {
  const section = portalSecuritySection(gates);
  for (const [label, mutant] of [
    ['fresh build removed', section.replace('pnpm --filter @brightpath/portal build', 'true')],
    [
      'style fixture build removed',
      section.replace(
        '--config e2e/fixtures/selfhost-styles/vite.config.ts',
        '--config missing.ts'
      ),
    ],
    [
      'portal build failure masked by fixture success',
      section.replace('build 2>&1 &&', 'build 2>&1;'),
    ],
    [
      'build status forged',
      section.replace('PORTAL_SECURITY_BUILD_STATUS=$?', 'PORTAL_SECURITY_BUILD_STATUS=0'),
    ],
    [
      'build failure ignored',
      section.replace('PORTAL_SECURITY_BUILD_STATUS" -ne 0', 'PORTAL_SECURITY_BUILD_STATUS" -lt 0'),
    ],
    [
      'browser suite removed',
      section.replace(
        /pnpm --filter @brightpath\/portal exec playwright test \\\s+--reporter=json --fail-on-flaky-tests/,
        'true'
      ),
    ],
    [
      'browser status forged',
      section.replace('PORTAL_SECURITY_STATUS=$?', 'PORTAL_SECURITY_STATUS=0'),
    ],
    [
      'verifier status forged',
      section.replace('PORTAL_SECURITY_VERIFY_STATUS=$?', 'PORTAL_SECURITY_VERIFY_STATUS=0'),
    ],
    [
      'browser failure ignored',
      section.replace('PORTAL_SECURITY_STATUS" -ne 0', 'PORTAL_SECURITY_STATUS" -lt 0'),
    ],
    [
      'verifier failure ignored',
      section.replace(
        'PORTAL_SECURITY_VERIFY_STATUS" -ne 0',
        'PORTAL_SECURITY_VERIFY_STATUS" -lt 0'
      ),
    ],
  ]) {
    assert.throws(
      () => assertPortalSecurityLane(mutant),
      undefined,
      `${label} should make the wiring proof fail`
    );
  }
});

test('portal security wiring proof rejects report and identity-proof mutations', () => {
  const section = portalSecuritySection(gates);
  for (const [label, from, to] of [
    ['fresh preview URL unpinned', 'APP_URL=http://127.0.0.1:8080', 'APP_URL=$APP_URL'],
    [
      'JSON output detached',
      'PLAYWRIGHT_JSON_OUTPUT_FILE="$PORTAL_SECURITY_REPORT"',
      'UNUSED_REPORT="$PORTAL_SECURITY_REPORT"',
    ],
    ['JSON reporter removed', '--reporter=json', '--reporter=line'],
    [
      'custody flaky acceptance enabled',
      '--config playwright.session.config.ts --workers=2 --fail-on-flaky-tests',
      '--config playwright.session.config.ts --workers=2',
    ],
    [
      'full-suite flaky acceptance enabled',
      '--reporter=json --fail-on-flaky-tests',
      '--reporter=json',
    ],
    ['runtime verifier removed', 'node scripts/verify-portal-security-report.mjs', 'node -e true'],
    [
      'verifier mutation suite removed',
      'scripts/verify-portal-security-report.test.mjs 21',
      'scripts/removed.test.mjs 19',
    ],
    [
      'helper contract suite weakened',
      'security-spec-assertions.check.ts 9',
      'security-spec-assertions.check.ts 0',
    ],
  ]) {
    assertPortalSecurityMutantRejected(section, label, from, to);
  }
});

test('portal security lane has no aggregate line-summary acceptance path', () => {
  const section = portalSecuritySection(gates);
  assert.doesNotMatch(section, /--reporter=line/);
  assert.doesNotMatch(section, /PORTAL_SECURITY_(?:MIN|MAX|TOTAL|PASSED|SKIPPED)/);
  assert.doesNotMatch(section, /awk .*passed|awk .*skipped/);
});

test('portal security Playwright serves the fresh build without server reuse', () => {
  assert.match(portalPlaywrightConfig, /retries: 0/);
  assert.match(portalPlaywrightConfig, /forbidOnly: Boolean\(process\.env\.CI\)/);
  assert.match(
    portalPlaywrightConfig,
    /baseURL: process\.env\.APP_URL \|\| `http:\/\/127\.0\.0\.1:\$\{localPort\}`/
  );
  assert.match(portalPlaywrightConfig, /const localPort = Number\(process\.env\.E2E_PORT \|\| '8080'\)/);
  assert.match(portalPlaywrightConfig, /!Number\.isInteger\(localPort\) \|\| localPort < 1 \|\| localPort > 65535/);
  assert.match(portalPlaywrightConfig, /process\.env\.E2E_SERVE_BUILD === 'true'/);
  assert.match(portalPlaywrightConfig, /command: productionBuildRequired/);
  assert.match(portalPlaywrightConfig, /`pnpm preview --host 127\.0\.0\.1 --port \$\{localPort\} --strictPort`/);
  assert.match(portalPlaywrightConfig, /port: localPort/);
  assert.match(
    portalPlaywrightConfig,
    /reuseExistingServer: !process\.env\.CI && !productionBuildRequired/
  );
  assert.match(portalViteConfig, /configurePreviewServer\(server\)/);
  assert.match(portalViteConfig, /server\.middlewares\.use\(addSecurityHeaders\)/);
});

test('portal full-suite wiring rejects production-mode and suite-narrowing mutations', () => {
  const section = portalSecuritySection(gates);
  const mutations = [
    section.replace('NODE_ENV=production', 'NODE_ENV=test'),
    section.replaceAll('NODE_ENV=production', 'NODE_ENV=test'),
    section.replace(
      /exec playwright test \\\s+--reporter=json/,
      'exec playwright test e2e/security.spec.ts \\\n        --reporter=json'
    ),
    section.replace('E2E_ADMIN_EMAIL= \\', 'E2E_ADMIN_EMAIL="$E2E_ADMIN_EMAIL" \\'),
  ];
  for (const mutant of mutations) {
    assert.throws(() => assertPortalSecurityLane(mutant));
  }
});

const custodyManifestTitles = [
  'SEC-097 navigation mid-refresh keeps the successor cookie; true replay is refused',
  'SEC-071 sign-out removes tenant residue from real browser storage',
  'SEC-071 same-tab principal switch purges the previous onboarding draft before admission',
];

function assertPortalReportContract(verifier, manifest, config) {
  assert.equal(
    manifest.match(/^ {2}Object\.freeze\(\[/gm)?.length,
    138,
    'the exact portal E2E manifest must bind all 138 default-discovery tests, including the three custody cases (8937f32e7d); gate [71] owns the 12 selfhost cases'
  );
  for (const title of custodyManifestTitles) {
    assert.ok(
      manifest.includes(
        `  Object.freeze([\n    'portal-session-custody.spec.ts',\n    '${title}',\n    'pass',\n  ]),`
      ),
      `the exact custody identity and pass category must remain pinned: ${title}`
    );
  }
  assert.match(verifier, /import \{ EXPECTED_E2E_TESTS \} from '\.\/portal-e2e-manifest\.mjs'/);
  assert.match(
    verifier,
    /exactKeys\(fullKeys, expectedManifestKeys, 'full portal E2E test manifest'\)/
  );
  assert.match(verifier, /if \(kind === 'pass'\) assertLocalPass\(record\)/);
  assert.match(verifier, /else assertExplicitSkip\(record, kind\)/);
  assert.match(verifier, /project\?\.retries === 0/);
  assert.match(verifier, /report\.config\?\.forbidOnly === true/);
  assert.match(verifier, /report\.config\?\.failOnFlakyTests === true/);
  assert.match(verifier, /results\.length === 1/);
  assert.match(config, /retries: 0/);
  assert.match(config, /outputDir: '\.\/test-results\/portal'/);
}

test('portal report verifier binds every identity, category, annotation, and one-attempt policy', () => {
  assertPortalReportContract(portalE2EReportVerifier, portalE2EManifest, portalPlaywrightConfig);
  assert.match(
    portalPlaywrightConfig,
    /testIgnore: \['roles\/\*\*', 'selfhost-headers\.spec\.ts'\]/
  );
  const selfhost = gates.split('hr; echo "[71]')[1].split('hr; echo "[72]')[0];
  assert.match(selfhost, /pnpm --filter @brightpath\/portal build/);
  assert.match(
    selfhost,
    /--config playwright\.selfhost\.config\.ts --workers=2 --reporter=json --fail-on-flaky-tests/
  );
  assert.match(selfhost, /assert\.equal\(report\.stats\.expected, 12\)/);
  assert.match(selfhost, /assert\.equal\(test\.results\.length, 1\)/);
  assert.match(selfhost, /SELFHOST_BROWSER_STATUS" -ne 0.*SELFHOST_BROWSER_VERIFY_STATUS" -ne 0/);
});

test('portal report wiring rejects parser, manifest, category, and retry mutations', () => {
  const mutations = [
    ...custodyManifestTitles.map((title) => [
      portalE2EReportVerifier,
      portalE2EManifest.replace(title, `${title} renamed`),
      portalPlaywrightConfig,
    ]),
    [
      portalE2EReportVerifier.replace(
        'exactKeys(fullKeys, expectedManifestKeys',
        'void (fullKeys, expectedManifestKeys'
      ),
      portalE2EManifest,
      portalPlaywrightConfig,
    ],
    [
      portalE2EReportVerifier.replace(
        'else assertExplicitSkip(record, kind);',
        'else assertLocalPass(record);'
      ),
      portalE2EManifest,
      portalPlaywrightConfig,
    ],
    [
      portalE2EReportVerifier.replace('results.length === 1', 'results.length >= 1'),
      portalE2EManifest,
      portalPlaywrightConfig,
    ],
    [
      portalE2EReportVerifier,
      portalE2EManifest.replace(/^ {2}Object\.freeze\(\[\n[\s\S]*?^ {2}\]\),\n/m, ''),
      portalPlaywrightConfig,
    ],
    [
      portalE2EReportVerifier,
      portalE2EManifest,
      portalPlaywrightConfig.replace('retries: 0', 'retries: 1'),
    ],
    [
      portalE2EReportVerifier,
      portalE2EManifest,
      portalPlaywrightConfig.replace(
        "outputDir: './test-results/portal'",
        "outputDir: './test-results'"
      ),
    ],
  ];
  for (const [verifier, manifest, config] of mutations) {
    assert.notDeepEqual(
      [verifier, manifest, config],
      [portalE2EReportVerifier, portalE2EManifest, portalPlaywrightConfig],
      'each mutation must change the contract it is meant to challenge'
    );
    assert.throws(() => assertPortalReportContract(verifier, manifest, config));
  }
});

test('every fast workflow semantic guard runs in the local mirror', () => {
  for (const guard of [
    'scripts/test-deploy-smoke-workflows.py',
    'scripts/test-security-workflow-guards.py',
    'scripts/test-schema-validation-guards.py',
    'scripts/test_brightpath_semgrep_rules.py',
  ]) {
    assert.ok(gates.includes(`python3 ${guard}`), `${guard} is absent from the mirror`);
  }
});

test('the local unbounded-query gate uses the all-call parser', () => {
  assert.ok(gates.includes('python3 scripts/code-quality-subgates.py unbounded-queries'));
});

test('the clause-completeness scanners run both mutation proof and live gate', () => {
  for (const scanner of [
    'scan-unbounded-materialization.mjs',
    'scan-unapplied-schema-deps.mjs',
    'scan-query-contract-drift.mjs',
    'check-endpoint-dto-binding.mjs',
  ]) {
    assert.ok(
      gates.includes(`node scripts/${scanner} --selftest && node scripts/${scanner}`),
      `${scanner} is not fail-closed in the local mirror`
    );
  }
});

test('the source-ignore audit covers every repository source root and anchored rules', () => {
  for (const root of [
    'apps/flutter/lib',
    'apps/flutter/test',
    'packages/dart-sdk/lib',
    'supabase/migrations',
    'scripts',
    '.github/workflows',
    '.claude/hooks',
    'backend/test',
    'backend/prisma',
  ]) {
    assert.ok(gates.includes(root), `source-ignore audit omits ${root}`);
  }
  assert.doesNotMatch(gates, /pattern\.startswith\(\("!", "\/"\)\)/);
});

test('one-off and generated ignore rules are scoped to their intended roots', () => {
  for (const unsafe of ['_*.mjs', '_*.js', '_*.py', '*_dump.sql', '*.g.dart']) {
    assert.ok(!gitignore.split('\n').includes(unsafe), `unscoped ignore remains: ${unsafe}`);
  }
  assert.match(gitignore, /^\/_\*\.mjs$/m);
  assert.match(gitignore, /^\/\*_dump\.sql$/m);
  assert.match(gitignore, /^\/apps\/flutter\/lib\/\*\*\/\*\.g\.dart$/m);
  assert.match(gitignore, /^\/packages\/dart-sdk\/lib\/\*\*\/\*\.g\.dart$/m);
});

test('there are no uncollected database assertion suites outside the migration runner', () => {
  let orphanSqlSuites = [];
  try {
    orphanSqlSuites = readdirSync(new URL('../supabase/tests/', import.meta.url)).filter((name) =>
      name.endsWith('.sql')
    );
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  assert.deepEqual(orphanSqlSuites, []);
  assert.ok(migrationRunner.includes('r122_postgrest_privilege_boundaries.test.mjs'));
});

test('the transition CLI requires independent pins for every mutable authority', () => {
  for (const option of [
    'reconciliation-sha256',
    'findings-sha256',
    'verification-plan-sha256',
    'protocol-bundle-manifest-sha256',
    'protocol-launch-receipt-sha256',
  ]) {
    assert.ok(controlPlane.includes(`"${option}",`), `${option} is not a required CLI pin`);
  }
  assert.match(
    controlPlane,
    /origin_correction\.add_argument\("--reconciliation-sha256", required=True\)/
  );
  assert.match(
    controlPlane,
    /check_origin_correction\.add_argument\("--correction-sha256", required=True\)/
  );
  assert.match(
    controlPlane,
    /check_origin_correction\.add_argument\("--reconciliation-sha256", required=True\)/
  );
});

test('the protocol launcher uses retained descriptors and a closed environment', () => {
  assert.match(controlPlane, /"-B",\s+"-I",\s+"-S",\s+"-c",\s+PROTOCOL_DESCRIPTOR_LOADER/);
  assert.match(controlPlane, /pass_fds=inherited_descriptors/);
  assert.match(controlPlane, /__protocol_retained_fd_loader__/);
  assert.match(controlPlane, /__protocol_retained_sha256__/);
  assert.doesNotMatch(controlPlane, /sys\.path\.insert\(0, os\.path\.dirname\(source_path\)\)/);
  const environmentStart = controlPlane.indexOf('def _closed_protocol_environment');
  const environmentEnd = controlPlane.indexOf('\n\n\ndef launch_protocol_tool', environmentStart);
  const environment = controlPlane.slice(environmentStart, environmentEnd);
  assert.ok(environmentStart >= 0 && environmentEnd > environmentStart);
  assert.doesNotMatch(environment, /["'](?:HOME|CODEX_HOME)["']/);
});

test('protocol receipt replay enforces exact command-specific file tree and output maps', () => {
  assert.match(controlPlane, /PROTOCOL_COMMAND_FILE_INPUT_OPTIONS/);
  assert.match(controlPlane, /PROTOCOL_COMMAND_NEW_FILE_OPTIONS/);
  assert.match(controlPlane, /PROTOCOL_COMMAND_NEW_TREE_OPTIONS/);
  assert.match(controlPlane, /actual_files != expected_files/);
  assert.match(controlPlane, /tree input bindings are not exact for the subcommand/);
  assert.match(controlPlane, /resumable bindings are not exact for the subcommand/);
  assert.match(controlPlane, /output bindings are not exact for the subcommand/);
  assert.match(controlPlane, /protocol launch bundle anchor differs from the launch source/);
});

test('late findings extend the immutable inventory append-only with exact caller pins', () => {
  assert.match(controlPlane, /LATE_FINDING_LEDGER_FILENAME = "late-findings-20260904\.json"/);
  assert.match(
    controlPlane,
    /SUPERSEDING_CANDIDATE_INVENTORY_KIND = \(\s+"R123_R124_TAKEOVER_CANDIDATES_SUPERSEDING"/
  );
  assert.match(controlPlane, /LEGACY_CANDIDATE_COUNT = 1559/);
  assert.match(controlPlane, /len\(findings\) != expected_findings/);
  assert.match(controlPlane, /late finding digest is stale or duplicated/);
  assert.match(controlPlane, /expected_candidates != len\(candidates\)/);
  assert.match(controlPlane, /value\["candidates"\] != expected_candidates/);
  assert.match(controlPlane, /base_inventory_sha256=args\.base_inventory_sha256/);
  assert.match(controlPlane, /late_ledger_sha256=args\.late_ledger_sha256/);
});

test('payment reversal DB binding and money-lock reproducers stay wired into the migration gate', () => {
  const ledgerSource = readFileSync(
    new URL('../supabase/migrations/tests/payment_reversal_ledger.test.mjs', import.meta.url),
    'utf8'
  );
  const bindingSource = readFileSync(
    new URL(
      '../supabase/migrations/tests/payment_reversal_source_money_binding.test.mjs',
      import.meta.url
    ),
    'utf8'
  );
  assert.match(migrationRunner, /supabase\/migrations\/tests\/payment_reversal_ledger\.test\.mjs/);
  assert.match(
    migrationRunner,
    /supabase\/migrations\/tests\/payment_reversal_source_money_binding\.test\.mjs/
  );
  assert.match(ledgerSource, /BP-PAYMENT-REVERSAL-001/);
  assert.match(bindingSource, /BP-PAYMENT-REVERSAL-001/);
  assert.match(migrationRunner, /MINIMUM_PORTABLE_MIGRATION_TESTS=1304/);
  assert.match(migrationRunner, /MINIMUM_PORTABLE_MIGRATION_TESTS=1304/);
});

function assertListACapacityWiring(source) {
  const start = source.indexOf('hr; echo "[71]');
  const end = source.indexOf('hr; echo "[72]', start);
  assert.ok(start >= 0 && end > start);
  const section = source.slice(start, end);
  assert.match(section, /deploy\/selfhost\/tests\/list-a-capacity\.test\.mjs\) ;;/);
  assert.match(
    section,
    /node_test_floor 'list-A retained capacity and headroom \(INV-VERIFY-086\)' deploy\/selfhost\/tests\/list-a-capacity\.test\.mjs 10\n\[ \$\? -ne 0 \] && fail=1/
  );
}

test('gate 71 runs all ten list-A capacity cases and propagates their status', () => {
  assertListACapacityWiring(gates);
});

test('gate 71 capacity wiring rejects an inventory-only registration', () => {
  const mutant = gates.replace(
    "node_test_floor 'list-A retained capacity and headroom (INV-VERIFY-086)' deploy/selfhost/tests/list-a-capacity.test.mjs 10",
    ''
  );
  assert.notEqual(mutant, gates);
  assert.throws(() => assertListACapacityWiring(mutant));
});

test('gate 71 capacity wiring rejects a missing inventory entry or a reduced floor', () => {
  for (const text of [
    'deploy/selfhost/tests/list-a-capacity.test.mjs) ;;',
    'deploy/selfhost/tests/list-a-capacity.test.mjs 10',
  ]) {
    const mutant = gates.replace(text, 'missing-capacity-registration');
    assert.notEqual(mutant, gates);
    assert.throws(() => assertListACapacityWiring(mutant));
  }
});
