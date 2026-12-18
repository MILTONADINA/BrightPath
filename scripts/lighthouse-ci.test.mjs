import { mkdtemp } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function readJson(relativePath) {
  return JSON.parse(await readFile(resolve(repoRoot, relativePath), 'utf8'));
}

test('Lighthouse budgets use the root-array format required by LHCI', async () => {
  const budgets = await readJson('apps/portal/lighthouse-budget.json');

  assert.ok(Array.isArray(budgets), 'budget file root must be an array');
  assert.ok(budgets.length > 0, 'at least one performance budget is required');
});

test('performance workflow isolates collection and runs fail-closed assertions', async () => {
  const workflow = await readFile(resolve(repoRoot, '.github/workflows/performance.yml'), 'utf8');
  // INV-SEC-084: third-party actions are pinned to a commit SHA with the tag
  // in a trailing comment, so the collection action is recognised in that form.
  const actionIndex = workflow.search(/uses: treosh\/lighthouse-ci-action@[0-9a-f]{40} # v12\b/);
  const enforcementIndex = workflow.indexOf('node scripts/run-lighthouse-assertions.mjs');
  const functionalCheckIndex = workflow.indexOf('node scripts/check-preview.mjs');

  assert.ok(actionIndex >= 0, 'Lighthouse collection action is missing');
  for (const triggerPath of [
    '.github/workflows/performance.yml',
    '.lighthouserc.json',
    'package.json',
    'pnpm-workspace.yaml',
    'scripts/lighthouse-ci.test.mjs',
    'scripts/run-lighthouse-assertions.mjs',
  ]) {
    const escapedPath = triggerPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.equal(
      workflow.match(new RegExp(`- ['"]${escapedPath}['"]`, 'g'))?.length,
      2,
      `${triggerPath} changes must trigger the real Lighthouse job`
    );
  }
  assert.match(workflow, /configPath:\s*\.\/apps\/portal\/lighthouserc\.collect\.json/);
  assert.doesNotMatch(
    workflow,
    /budgetPath:/,
    'the action discards the LHCI assert exit code; it must only collect'
  );
  assert.ok(
    enforcementIndex > actionIndex,
    'fail-closed assertions must run after Lighthouse collection'
  );
  assert.ok(
    functionalCheckIndex >= 0 && functionalCheckIndex < actionIndex,
    'the portal must prove it is functional before Lighthouse audits it'
  );
  // Gate [75]: the portal reads no storage key, so the build must not get one.
  assert.doesNotMatch(workflow, /VITE_STORAGE_ENCRYPTION_KEY/);
  assert.doesNotMatch(workflow, /VITE_SUPABASE_PUBLISHABLE_KEY:\s*test-key(?:\s|$)/);
  assert.match(
    workflow,
    /vite preview --host 127\.0\.0\.1 --port 4173/,
    'the preview server must bind the same IPv4 host used by browser probes'
  );
  assert.match(
    workflow,
    /curl [^\n]*--retry-connrefused http:\/\/127\.0\.0\.1:4173\//,
    'server readiness must fail closed while retrying the explicit IPv4 endpoint'
  );
  assert.match(workflow, /urls:\s*\|\s*\n\s*http:\/\/127\.0\.0\.1:4173/);

  const collectConfig = await readJson('apps/portal/lighthouserc.collect.json');
  assert.ok(collectConfig.ci?.collect, 'collection config is missing ci.collect');
  assert.equal(
    collectConfig.ci.assert,
    undefined,
    'collection action must not own assertions because it ignores their exit code'
  );
});

test('the repository pins the LHCI executable used by the fail-closed step', async () => {
  const packageJson = await readJson('package.json');

  assert.equal(packageJson.devDependencies?.['@lhci/cli'], '0.17.0');
});

test('the root engines.node floor covers every locked package the LHCI toolchain installs', async () => {
  // @lhci/cli 0.16+ (Lighthouse 13) requires Node >= 22.19; a lock that raises the
  // workspace floor while package.json still declares a lower one hides that from
  // every Node 20 consumer (deps-2 verdict finding 2).
  const { readLock, importerNodeFloor, rangeFloor, compareVersions } = await import('./lock-node-engine-floor.mjs');
  const packageJson = await readJson('package.json');
  const declared = rangeFloor(packageJson.engines?.node ?? '*');
  const { floor, by } = importerNodeFloor(readLock(resolve(repoRoot, 'pnpm-lock.yaml')), '.');
  assert.ok(
    compareVersions(declared, floor) >= 0,
    `package.json engines.node admits ${declared.join('.')} but ${by} needs ${floor.join('.')}`,
  );
});

test('landing-page dependencies stay out of eager manual chunks', async () => {
  const viteConfig = await readFile(resolve(repoRoot, 'apps/portal/vite.config.ts'), 'utf8');

  assert.doesNotMatch(viteConfig, /\bmanualChunks\s*:/);
});

test('role-only route pages are not imported into the public entry bundle', async () => {
  for (const relativePath of [
    'apps/portal/src/routes/nurse.routes.tsx',
    'apps/portal/src/routes/counselor.routes.tsx',
    'apps/portal/src/routes/shared.routes.imports.ts',
  ]) {
    const source = await readFile(resolve(repoRoot, relativePath), 'utf8');
    assert.doesNotMatch(
      source,
      /^import\s+.+\s+from\s+["']@\/pages\//m,
      `${relativePath} eagerly imports a role-only page`
    );
  }
});

test('the root launcher keeps the full application behind a dynamic import', async () => {
  const app = await readFile(resolve(repoRoot, 'apps/portal/src/App.tsx'), 'utf8');
  const publicRoutes = await readFile(
    resolve(repoRoot, 'apps/portal/src/routes/public.routes.tsx'),
    'utf8'
  );
  const sessionAwareIndex = await readFile(
    resolve(repoRoot, 'apps/portal/src/pages/SessionAwareIndex.tsx'),
    'utf8'
  );

  assert.match(app, /lazy\(\s*\(\) => import\(["']@\/AuthenticatedApplication["']\)/);
  assert.doesNotMatch(app, /^import\s+.+\s+from\s+["']@\/contexts\/AuthContext/m);
  assert.doesNotMatch(app, /^import\s+.+\s+from\s+["']@\/routes["']/m);
  assert.doesNotMatch(app, /^import\s+.+\s+from\s+["']@\/components\/DirectionProvider["']/m);
  assert.doesNotMatch(app, /^import\s+.+\s+from\s+["']@\/components\/shared\/ErrorBoundary["']/m);
  // ADR-005 (9068095e21): the launcher no longer reads a persisted provider session to pick the
  // root route; it only purges legacy keys, and never reads a stored credential value.
  assert.match(app, /^purgeLegacyBrowserSession\(\);$/m);
  assert.doesNotMatch(app, /hasPersistedAuthSession|localStorage\.getItem/);
  assert.match(publicRoutes, /import SessionAwareIndex from ["']@\/pages\/SessionAwareIndex["']/);
  assert.match(sessionAwareIndex, /function SessionAwareIndex\(\)/);
  assert.match(sessionAwareIndex, /navigate\(["']\/auth["'], \{ replace: true \}\)/);
});

test('optional monitoring SDKs are never requested (telemetry off, INV-SEC-054)', async () => {
  const main = await readFile(resolve(repoRoot, 'apps/portal/src/main.tsx'), 'utf8');

  // The dynamic-import gates for Sentry and PostHog were removed with the SDKs.
  // telemetry-off.test.ts owns the full guard; this asserts the entry point
  // still requests neither SDK, now without any deployment key.
  assert.doesNotMatch(main, /VITE_SENTRY_DSN|VITE_POSTHOG_KEY/);
  assert.doesNotMatch(main, /import\(\s*["']\.\/lib\/monitoring\/sentry["']\s*\)/);
  assert.doesNotMatch(main, /import\(\s*["']\.\/lib\/posthog["']\s*\)/);
});

test('anonymous launcher excludes authenticated bootstrap dependencies', async () => {
  const main = await readFile(resolve(repoRoot, 'apps/portal/src/main.tsx'), 'utf8');
  const authenticated = await readFile(
    resolve(repoRoot, 'apps/portal/src/AuthenticatedApplication.tsx'),
    'utf8'
  );

  assert.match(main, /from ["']\.\/lib\/error-handler\/filters["']/);
  assert.doesNotMatch(main, /from ["']\.\/lib\/error-handler["']/);
  assert.doesNotMatch(main, /terminal-unauthorized-handler|validateEnv|\.\/lib\/env/);
  assert.match(authenticated, /import ["']@\/lib\/auth\/terminal-unauthorized-handler["']/);
  assert.match(authenticated, /validateAuthenticatedEnvironment\(\)/);
});

test('browser error monitoring is off: no Sentry SDK, replay or tracing payloads (INV-SEC-054)', async () => {
  // apps/portal/src/lib/monitoring/sentry.ts was deleted with the Sentry SDK.
  // The telemetry-off guard now owns the "no SDK" rule (@sentry/browser and
  // @sentry/react are forbidden package imports), so assert that guard is wired.
  assert.equal(existsSync(resolve(repoRoot, 'apps/portal/src/lib/monitoring/sentry.ts')), false);
  const telemetryOff = await readFile(
    resolve(repoRoot, 'apps/portal/src/tests/security/telemetry-off.test.ts'),
    'utf8'
  );

  assert.match(telemetryOff, /'@sentry\/browser'/);
  assert.match(telemetryOff, /'@sentry\/react'/);
});

test('web fonts do not block the pre-rendered first paint', async () => {
  const html = await readFile(resolve(repoRoot, 'apps/portal/index.html'), 'utf8');
  const launcher = await readFile(resolve(repoRoot, 'apps/portal/src/pages/Index.tsx'), 'utf8');

  // The first-school portal ships no web font at all: the shell and the app paint with the
  // system font stack, so no font request (remote stylesheet, preconnect, deferred loader or
  // @font-face download) can delay or repaint the pre-rendered first paint.
  const shell = await readFile(resolve(repoRoot, 'apps/portal/public/shell.css'), 'utf8');
  assert.doesNotMatch(html, /fonts\.(?:googleapis|gstatic)\.com/);
  assert.doesNotMatch(html, /load-fonts\.js|bp-font-stylesheet|@font-face|Fraunces/);
  assert.match(html, /<link rel="stylesheet" href="\/shell\.css" \/>/);
  assert.doesNotMatch(shell, /@font-face|@import|url\(|Fraunces/);
  assert.match(shell, /font-family:[^;]*-apple-system[^;]*sans-serif/);
  assert.match(html, /<script type="module" async src="\/src\/main\.tsx"><\/script>/);
  assert.doesNotMatch(
    launcher,
    /fontFamily:\s*['"](?:\\?['"])?Fraunces/,
    'the launcher LCP must not repaint when the deferred display font arrives'
  );
});

test('assertion runner stops and fails when the budget assertion fails', async () => {
  const runnerUrl = pathToFileURL(resolve(repoRoot, 'scripts/run-lighthouse-assertions.mjs'));
  const { runLighthouseAssertions } = await import(runnerUrl.href);
  const calls = [];

  assert.throws(
    () =>
      runLighthouseAssertions({
        executable: 'lhci-test-double',
        readDirectory: () => ['lhr-1.json'],
        spawn(command, args) {
          calls.push([command, args]);
          return { status: 1 };
        },
      }),
    /budget assertion failed/
  );
  assert.deepEqual(calls, [
    [
      'lhci-test-double',
      ['assert', '--no-lighthouserc', '--budgetsFile=apps/portal/lighthouse-budget.json'],
    ],
  ]);
});

test('assertion runner also propagates category assertion failures', async () => {
  const runnerUrl = pathToFileURL(resolve(repoRoot, 'scripts/run-lighthouse-assertions.mjs'));
  const { runLighthouseAssertions } = await import(runnerUrl.href);
  const calls = [];

  assert.throws(
    () =>
      runLighthouseAssertions({
        executable: 'lhci-test-double',
        readDirectory: () => ['lhr-1.json'],
        spawn(command, args) {
          calls.push([command, args]);
          return { status: calls.length === 1 ? 0 : 2 };
        },
      }),
    /category assertion failed/
  );
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1], ['lhci-test-double', ['assert', '--config=.lighthouserc.json']]);
});

test('assertion runner fails before spawning LHCI when collection produced no reports', async () => {
  const runnerUrl = pathToFileURL(resolve(repoRoot, 'scripts/run-lighthouse-assertions.mjs'));
  const { runLighthouseAssertions } = await import(runnerUrl.href);
  const emptyRoot = await mkdtemp(resolve(tmpdir(), 'brightpath-lhci-empty-'));
  await mkdir(resolve(emptyRoot, '.lighthouseci'));
  let spawnCalls = 0;

  try {
    assert.throws(
      () =>
        runLighthouseAssertions({
          cwd: emptyRoot,
          executable: 'lhci-test-double',
          spawn() {
            spawnCalls += 1;
            return { status: 0 };
          },
        }),
      /collection produced no lhr-<timestamp>\.json result files/
    );
    assert.equal(spawnCalls, 0, 'assertions must not run without an LHR');
  } finally {
    await rm(emptyRoot, { recursive: true, force: true });
  }
});
