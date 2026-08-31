import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const gates = readFileSync(new URL('./ci-local-gates.sh', import.meta.url), 'utf8');
const packageManifest = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);
const migrationRunner = readFileSync(
  new URL('./run-migration-regression-gate.sh', import.meta.url),
  'utf8',
);
const financePostgresRunner = readFileSync(
  new URL('./run-r124-finance-postgres-regression.sh', import.meta.url),
  'utf8',
);
const financeWriterBootstrap = readFileSync(
  new URL(
    '../supabase/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql',
    import.meta.url,
  ),
  'utf8',
);
const capturedCashPostgresProof = readFileSync(
  new URL(
    '../backend/src/finance/captured-cash-quarantine.postgres.integration.spec.ts',
    import.meta.url,
  ),
  'utf8',
);
const financeWriterPostgresProof = readFileSync(
  new URL(
    '../backend/src/finance/finance-writer-callgraph.postgres.integration.spec.ts',
    import.meta.url,
  ),
  'utf8',
);
const gitignore = readFileSync(
  new URL('../.gitignore', import.meta.url),
  'utf8',
);
const androidReleaseBuilder = readFileSync(
  new URL('./build-android-release.sh', import.meta.url),
  'utf8',
);
const loopNodes = readFileSync(
  new URL('./loop-graph/nodes.mjs', import.meta.url),
  'utf8',
);
const dockerVerificationSkill = readFileSync(
  new URL('../.claude/skills/docker-verify/SKILL.md', import.meta.url),
  'utf8',
);
const backendManifest = JSON.parse(
  readFileSync(new URL('../backend/package.json', import.meta.url), 'utf8'),
);

test('the local mirror cannot generate ignored Python bytecode before its source audit', () => {
  const exportIndex = gates.indexOf('export PYTHONDONTWRITEBYTECODE=1');
  const firstPythonIndex = gates.search(/\bpython3\b/);

  assert.notEqual(exportIndex, -1, 'Python bytecode suppression is missing');
  assert.notEqual(firstPythonIndex, -1, 'the local mirror has no Python gate');
  assert.ok(
    exportIndex < firstPythonIndex,
    'bytecode suppression must be exported before the first Python child',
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
        `require_files "mutation-stub scan \\(${label.replace('/', '\\/')}\\)" "\\$${count}" ${floor} \\|\\| MUT_CORPUS_OK=0`,
      ),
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
    /node scripts\/check-vendored-baseline-freshness\.mjs --selftest && node scripts\/check-vendored-baseline-freshness\.mjs/,
  );
});

test('canonical backend dependency binding remains a required local gate', () => {
  assert.match(
    gates,
    /node_test_floor 'canonical backend dependency binding' scripts\/canonical-backend-verification-deps\.test\.mjs 10/,
  );
  assert.match(gates, /\[ \$\? -ne 0 \] && fail=1/);
});

test('the legacy quick verification entry point has a fail-closed proof floor', () => {
  assert.match(
    gates,
    /node_test_floor 'quick verification fail-closed compatibility' scripts\/quick-verify\.test\.mjs 3/,
  );
});

test('the local edge suite fails closed when Deno is unavailable', () => {
  assert.doesNotMatch(gates, /SKIP: deno not installed locally/);
  assert.match(gates, /FAIL: deno is not installed — the edge suite cannot run/);
});

test('R122 and operational Supabase wiring proofs are non-vacuous required gates', () => {
  assert.match(
    gates,
    /node_test_floor 'R122 verification wiring' scripts\/r122-verification-wiring\.test\.mjs 29/,
  );
  assert.match(
    gates,
    /node_test_floor 'operational Supabase error handling' scripts\/operational-supabase-errors\.test\.mjs 3/,
  );
});

test('the portal mirror shards isolated Vitest runs and aggregates every shard', () => {
  assert.match(gates, /PORTAL_SHARDS=3/);
  assert.match(gates, /--shard="\$PORTAL_SHARD_INDEX\/\$PORTAL_SHARDS"/);
  assert.match(
    gates,
    /PORTAL_PASSED=\$\(\(PORTAL_PASSED \+ PORTAL_SHARD_PASSED\)\)/,
  );
  assert.match(gates, /PORTAL_TEST_STATUS=\$PORTAL_SHARD_STATUS/);
  assert.match(gates, /across \$PORTAL_SHARDS isolated shards/);
});

test('the tracked hook is installed through a worktree-portable hooks path', () => {
  assert.equal(packageManifest.scripts.prepare, 'git config core.hooksPath .husky');
  assert.match(gates, /HOOKS_DIR" != "\.husky"/);
});

test('the hook gate validates the executable mode stored in Git', () => {
  assert.match(gates, /git ls-files -s -- \.husky\/pre-commit/);
  assert.match(gates, /HOOK_INDEX_MODE" != "100755"/);
});

test('the dangerous-bash proof floor is ratcheted to the complete suite', () => {
  assert.match(gates, /DANGEROUS_BASH_TESTS" -lt 185/);
});

test('all post-edit hooks prove checkout resolution outside the root cwd', () => {
  assert.match(
    gates,
    /node_test_floor 'post-edit checkout-path regression suite' \.claude\/hooks\/checkout-path\.test\.mjs 5/,
  );
});

test('every current migration semantic suite is pinned at the current file and test floors', () => {
  const files = readdirSync(
    new URL('../supabase/migrations/tests/', import.meta.url),
  ).filter((name) => name.endsWith('.test.mjs'));
  assert.equal(files.length, 33);
  assert.match(migrationRunner, /MINIMUM_MIGRATION_FILES=33/);
  assert.match(migrationRunner, /MINIMUM_PORTABLE_MIGRATION_TESTS=90/);
  assert.match(migrationRunner, /MINIMUM_R124_FINANCE_PGLITE_TESTS=46/);
  assert.match(migrationRunner, /MINIMUM_MIGRATION_TESTS=136/);
  for (const file of files) {
    assert.ok(
      migrationRunner.includes(`supabase/migrations/tests/${file}`),
      `${file} is not pinned by the migration runner`,
    );
  }
});

test('the R124 finance PGlite and PostgreSQL proofs have independent non-vacuous floors', () => {
  assert.match(
    migrationRunner,
    /R124_FINANCE_PGLITE_FILE="supabase\/migrations\/tests\/r124_finance_relation_coherence\.test\.mjs"/,
  );
  assert.match(
    migrationRunner,
    /run-r124-finance-postgres-regression\.sh --selftest/,
  );
  assert.match(
    migrationRunner,
    /postgres_output=\$\(bash scripts\/run-r124-finance-postgres-regression\.sh 2>&1\)/,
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
    /JEST_TEST_FILE="src\/finance\/captured-cash-quarantine\.postgres\.integration\.spec\.ts"/,
  );
  assert.match(financePostgresRunner, /JEST_TEST_FLOOR=11/);
  assert.match(financePostgresRunner, /--runTestsByPath "\$JEST_TEST_FILE"/);
  assert.match(financePostgresRunner, /require_jest_floor/);
  assert.match(
    capturedCashPostgresProof,
    /import \{ reverseCapturedFeeAllocations \} from '\.\/captured-cash-quarantine\.helper'/,
  );
  assert.match(
    capturedCashPostgresProof,
    /reverseCapturedFeeAllocations\(tx, \{/,
  );
  assert.doesNotMatch(capturedCashPostgresProof, /jest\.mock\(/);
  assert.match(financePostgresRunner, /trap 'cleanup "\$\?"' EXIT/);
  assert.match(financePostgresRunner, /docker rm --force "\$CONTAINER_NAME"/);
  assert.doesNotMatch(financePostgresRunner, /SKIP:/);
});

test('the full-schema PostgreSQL proof executes every high-risk production finance writer with an exact floor', () => {
  assert.match(
    financePostgresRunner,
    /WRITER_POSTGRES_DATABASE="brightpath_r124_lock_writer_proof"/,
  );
  assert.match(financePostgresRunner, /WRITER_JEST_TEST_FLOOR=21/);
  assert.match(
    financePostgresRunner,
    /WRITER_JEST_TEST_FILE="src\/finance\/finance-writer-callgraph\.postgres\.integration\.spec\.ts"/,
  );
  for (const input of [
    'supabase/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql',
    'backend/prisma/migrations/0_baseline/migration.sql',
    'backend/prisma/applied-ddl.sql',
    '20260814120000_atomic_stripe_financial_lifecycle.sql',
    '20260825100000_allow_receipt_verification_payment_statuses.sql',
    '20260826090000_finance_relation_coherence_materializations.sql',
  ]) {
    assert.ok(financePostgresRunner.includes(input), `${input} is not replayed`);
  }
  assert.match(
    financePostgresRunner,
    /< "\$WRITER_SUPABASE_IDENTITIES_FIXTURE"/,
  );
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
      `${productionCall} is absent from the real PostgreSQL call-graph proof`,
    );
  }
  assert.match(financeWriterPostgresProof, /new PrismaClient\(\{/);
  assert.match(financeWriterPostgresProof, /new PrismaPg\(pool/);
  assert.doesNotMatch(financeWriterPostgresProof, /jest\.mock\(/);
});

test('the loop-graph proof floor is ratcheted to its complete suite', () => {
  assert.match(gates, /LOOP_GRAPH_TESTS" -lt 25/);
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
    /flutter: 'cd apps\/flutter && dart run build_runner build && FLUTTER_SUPPRESS_ANALYTICS=true flutter test'/,
  );
  const documentedGeneration = dockerVerificationSkill.indexOf('dart run build_runner build');
  const documentedTest = dockerVerificationSkill.indexOf('FLUTTER_SUPPRESS_ANALYTICS=true flutter test');
  assert.ok(documentedGeneration >= 0 && documentedGeneration < documentedTest);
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
      `${scanner} is not fail-closed in the local mirror`,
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
  assert.doesNotMatch(gates, /pattern\.startswith\(\(\"!\", \"\/\"\)\)/);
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
  const orphanSqlSuites = readdirSync(
    new URL('../supabase/tests/', import.meta.url),
  ).filter((name) => name.endsWith('.sql'));
  assert.deepEqual(orphanSqlSuites, []);
  assert.ok(
    migrationRunner.includes('r122_postgrest_privilege_boundaries.test.mjs'),
  );
});
