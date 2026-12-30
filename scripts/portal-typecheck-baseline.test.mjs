#!/usr/bin/env node
/**
 * Behavioural proof that the portal typecheck ratchet fails closed on its
 * baseline (INV-VERIFY-001).
 *
 * The baseline is the ONLY input that can make gate [9] / ci-simple.yml's
 * "TypeScript Check" fail, and it was read as
 *
 *     baseline=$(cat "$BASELINE_FILE" 2>/dev/null || echo 999999)
 *
 * which failed in both directions. A missing file became a 999999 ceiling. A
 * file carrying a provenance comment — the convention already used by
 * .semgrep-baseline and apps/portal/.vacuous-test-baseline — made `baseline` a
 * multi-line string, so both `[ "$count" -gt "$baseline" ]` and
 * `[ "$count" -lt "$baseline" ]` aborted with "integer expression expected";
 * with no `set -e`, control fell through to `echo PASS` and exit 0.
 *
 * The real script is executed here against a PATH-local `pnpm exec tsc` stub,
 * so production keeps its pinned workspace tool resolution while the proof is
 * still about gate behaviour rather than source text.
 */
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test, { after } from 'node:test';
import { existsSync } from 'node:fs';

const fixtureRoots = new Set();
after(() => {
  try {
    for (const root of fixtureRoots) rmSync(root, { recursive: true, force: true });
    for (const root of fixtureRoots) assert.equal(existsSync(root), false, 'portal fixture root leaked');
  } finally {
    for (const root of fixtureRoots) rmSync(root, { recursive: true, force: true });
  }
});
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  diagnosticMultiset,
  multisetTotal,
  parseBaseline,
  parseTscDiagnostics,
  serializeBaseline,
} from './portal-typecheck-diagnostics.mjs';
import {
  portalE2eInventory,
  portalSourceInventory,
  REVIEWED_SOURCE_EXCEPTIONS,
} from './portal-typecheck-source-membership.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RATCHET = 'scripts/portal-typecheck-ratchet.sh';
const PARSER = 'scripts/semgrep-baseline.py';
const DIAGNOSTIC_HELPER = 'scripts/portal-typecheck-diagnostics.mjs';
const SHRINK_ONLY_HELPER = 'scripts/shrink-only-ratchet.mjs';
const SOURCE_MEMBERSHIP_HELPER = 'scripts/portal-typecheck-source-membership.mjs';
const LEGACY_DIAGNOSTIC =
  "src/legacy.ts(1,1): error TS2345: Argument of type 'a' is not assignable.";
const FEE_DIAGNOSTIC =
  "src/components/fees/FeeProfileDialog.tsx(70,9): error TS2322: Type 'string' is not assignable to type 'tuition'.";
const ALL_APP_SOURCES = [...portalSourceInventory(REPO_ROOT)].sort();
const EXPECTED_APP_SOURCES = ALL_APP_SOURCES
  .filter((file) => !REVIEWED_SOURCE_EXCEPTIONS.has(file))
  .sort();
const ALL_E2E_SOURCES = [...portalE2eInventory(REPO_ROOT)].sort();

/**
 * A stub `pnpm`: it accepts only the exact `pnpm exec tsc` shape used by the
 * gate. App list mode prints a surface above the fixed 5,000-file floor; E2E
 * mode proves every inventory file is checked and has no errors. Other app invocations print
 * ERRORS semantic diagnostics and model the pinned compiler's warm exit 1 or
 * cold composite/build-info exit 2.
 */
const STUB = `#!/bin/sh
if [ "$1" != "exec" ] || [ "$2" != "tsc" ]; then
  echo "unexpected pnpm stub invocation: $*" >&2
  exit 64
fi
shift 2
if [ "$1" != "--pretty" ] || [ "$2" != "false" ]; then
  echo "portal ratchet did not request an exact --pretty false transcript" >&2
  exit 65
fi
shift 2
is_e2e=0
is_stripe=0
is_supabase_client=0
is_app_list=0
previous=""
for arg in "$@"; do
  if [ "$previous" = "-p" ] && [ "$arg" = "tsconfig.e2e.json" ]; then
    is_e2e=1
  fi
  if [ "$previous" = "-p" ] && [ "$arg" = "tsconfig.stripe-webhook.json" ]; then
    is_stripe=1
  fi
  if [ "$previous" = "-p" ] && [ "$arg" = "tsconfig.supabase-client.json" ]; then
    is_supabase_client=1
  fi
  if [ "$arg" = "--listFilesOnly" ]; then
    if [ "$is_supabase_client" -eq 1 ]; then
      [ "\${STUB_SUPABASE_CLIENT_FILES:-1}" -gt 0 ] && echo "/repo/apps/portal/src/integrations/supabase/client.ts"
      exit 0
    fi
    if [ "$is_stripe" -eq 1 ]; then
      i=0
      while [ "$i" -lt "\${STUB_STRIPE_FILES:-5}" ]; do
        case "$i" in
          0) echo "/repo/apps/portal/src/tests/webhooks/stripe-webhook.test.ts" ;;
          1) echo "/repo/supabase/functions/stripe-webhook/tenant-signing-secret.ts" ;;
          2) echo "/repo/supabase/functions/stripe-webhook/subscription-refund-coverage.ts" ;;
          3) echo "/repo/supabase/functions/_shared/stripe-amount.ts" ;;
          4) echo "/repo/supabase/functions/_shared/exact-money.ts" ;;
        esac
        i=$((i + 1))
      done
      exit 0
    fi
    if [ "$is_e2e" -eq 1 ]; then
      cat "$STUB_E2E_LIST_FILE"
      exit 0
    fi
    cat "$STUB_APP_LIST_FILE"
    exit 0
  fi
  if [ "$arg" = "--listFiles" ]; then
    is_app_list=1
  fi
  if [ "$previous" = "--tsBuildInfoFile" ]; then
    tsbuild="$arg"
  fi
  previous="$arg"
done
if [ "$is_supabase_client" -eq 1 ]; then
  if [ "\${STUB_SUPABASE_CLIENT_ERRORS:-0}" -gt 0 ]; then
    echo "src/integrations/supabase/client.ts(1,1): error TS2339: Property does not exist."
    exit 2
  fi
  exit 0
fi
if [ "$is_stripe" -eq 0 ] && [ "$is_e2e" -eq 0 ]; then
  repo=$(cd ../.. && pwd -P)
  case "$tsbuild" in
    /*) ;;
    *) echo "app tsc invocation lacks an absolute --tsBuildInfoFile (got '$tsbuild')" >&2; exit 66 ;;
  esac
  case "$tsbuild" in
    *node_modules*|"$repo"/*)
      echo "app tsc --tsBuildInfoFile must be outside the repo and node_modules (got '$tsbuild')" >&2
      exit 66
      ;;
  esac
  printf '%s\\n' "$tsbuild" > "$STUB_BUILDINFO_LOG"
fi
if [ "$is_stripe" -eq 1 ]; then
  i=0
  while [ "$i" -lt "\${STUB_STRIPE_ERRORS:-0}" ]; do
    echo "src/tests/webhooks/stripe-webhook.test.ts(1,1): error TS2305: Module has no exported member."
    i=$((i + 1))
  done
  [ "\${STUB_STRIPE_ERRORS:-0}" -gt 0 ] && exit 2
  exit 0
fi
if [ "$is_e2e" -eq 1 ]; then
  i=0
  while [ "$i" -lt "\${STUB_E2E_ERRORS:-0}" ]; do
    echo "e2e/file$i.ts(1,1): error TS2345: Argument of type 'a' is not assignable."
    i=$((i + 1))
  done
  [ "\${STUB_E2E_ERRORS:-0}" -gt 0 ] && exit 2
  cat "$STUB_E2E_LIST_FILE"
  exit 0
fi
i=0
legacy_errors=$((\${STUB_ERRORS:-0} - \${STUB_NOVEL_ERRORS:-0} - \${STUB_UNPARSEABLE_ERRORS:-0}))
while [ "$i" -lt "$legacy_errors" ]; do
  echo "src/legacy.ts($((i + 1)),1): error TS2345: Argument of type 'a' is not assignable."
  i=$((i + 1))
done
i=0
while [ "$i" -lt "\${STUB_NOVEL_ERRORS:-0}" ]; do
  echo "src/new-production.ts($((i + 1)),1): error TS2305: Module has no exported member 'drifted'."
  i=$((i + 1))
done
i=0
while [ "$i" -lt "\${STUB_UNPARSEABLE_ERRORS:-0}" ]; do
  echo "unparseable diagnostic error TS2345: parser must reject this transcript"
  i=$((i + 1))
done
if [ "\${STUB_FATAL_AFTER_DIAGNOSTIC:-0}" -ne 0 ]; then
  echo "FATAL: simulated compiler termination after an allowed diagnostic" >&2
  exit "\${STUB_FATAL_AFTER_DIAGNOSTIC}"
fi
if [ "$is_app_list" -eq 1 ]; then
  cat "$STUB_APP_LIST_FILE"
fi
[ "\${STUB_ERRORS:-0}" -gt 0 ] && exit "\${STUB_APP_DIAGNOSTIC_EXIT:-1}"
exit 0
`;

function identityBaselineForScalar(baselineText) {
  if (baselineText === null) return null;
  const records = baselineText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  if (records.length !== 1 || !/^\d+$/.test(records[0])) return null;
  const count = Number(records[0]);
  const transcript = Array.from({ length: count }, () => LEGACY_DIAGNOSTIC).join('\n');
  return serializeBaseline(diagnosticMultiset(parseTscDiagnostics(transcript)));
}

function harness(
  baselineText,
  identityBaselineText,
  {
    omitSourcePrefix = '',
    addSourceSymlink = false,
    typedSourceOmission = '',
    e2eFiles = ALL_E2E_SOURCES.length - 1,
    omitE2eFile = '',
    addE2eReplacement = false,
  } = {},
) {
  const root = mkdtempSync(join(tmpdir(), 'portal-ratchet-'));
  fixtureRoots.add(root);
  mkdirSync(join(root, 'scripts'), { recursive: true });
  const sourceRoot = join(root, 'apps', 'portal', 'src');
  mkdirSync(sourceRoot, { recursive: true });
  for (const file of ALL_APP_SOURCES) {
    const target = join(root, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, '');
  }
  for (const file of ALL_E2E_SOURCES) {
    const target = join(root, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, '');
  }
  const replacement = 'apps/portal/e2e/exact-membership-replacement.ts';
  if (addE2eReplacement) {
    const target = join(root, replacement);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, '');
  }
  if (addSourceSymlink) {
    const outside = join(root, 'outside-source.ts');
    writeFileSync(outside, 'export const escaped = true;\n');
    symlinkSync(outside, join(sourceRoot, 'symlink-escape.ts'), 'file');
  }
  const typedSources = [
    'apps/portal/src/membership-clean.mts',
    'apps/portal/src/membership-clean.cts',
    'apps/portal/src/membership-clean.d.mts',
    'apps/portal/src/membership-clean.d.cts',
  ];
  for (const file of typedSources) {
    const target = join(root, file);
    writeFileSync(target, 'export {};\n');
  }
  copyFileSync(RATCHET, join(root, 'scripts', 'portal-typecheck-ratchet.sh'));
  copyFileSync(PARSER, join(root, 'scripts', 'semgrep-baseline.py'));
  copyFileSync(DIAGNOSTIC_HELPER, join(root, 'scripts', 'portal-typecheck-diagnostics.mjs'));
  copyFileSync(SHRINK_ONLY_HELPER, join(root, 'scripts', 'shrink-only-ratchet.mjs'));
  copyFileSync(
    SOURCE_MEMBERSHIP_HELPER,
    join(root, 'scripts', 'portal-typecheck-source-membership.mjs'),
  );
  const compiledSources = [...EXPECTED_APP_SOURCES, ...typedSources].filter((file) =>
    !omitSourcePrefix ||
    !file.replace(/^apps\/portal\//, '').startsWith(omitSourcePrefix)
  ).filter((file) => !typedSourceOmission || !file.endsWith(typedSourceOmission));
  const appListFile = join(root, 'app-list-files.txt');
  writeFileSync(
    appListFile,
    `${compiledSources.map((file) => file.replace(/^apps\/portal\//, '')).join('\n')}\n`,
  );
  const e2eCandidates = [
    ...ALL_E2E_SOURCES.filter((file) =>
      file === 'apps/portal/playwright.config.ts' ||
      ALL_E2E_SOURCES.filter((candidate) => candidate !== 'apps/portal/playwright.config.ts')
          .slice(0, e2eFiles)
          .includes(file)
    ),
    ...(addE2eReplacement ? [replacement] : []),
  ].filter((file) => file !== omitE2eFile);
  const e2eListFile = join(root, 'e2e-list-files.txt');
  writeFileSync(
    e2eListFile,
    `${e2eCandidates.map((file) => file.replace(/^apps\/portal\//, '')).join('\n')}\n`,
  );
  const bin = join(root, 'bin');
  mkdirSync(bin, { recursive: true });
  const stub = join(bin, 'pnpm');
  writeFileSync(stub, STUB);
  chmodSync(stub, 0o755);
  if (baselineText !== null) {
    writeFileSync(join(root, 'apps', 'portal', '.typecheck-baseline'), baselineText);
  }
  if (identityBaselineText !== null) {
    writeFileSync(
      join(root, 'apps', 'portal', '.typecheck-diagnostics-baseline'),
      identityBaselineText,
    );
  }
  return {
    root,
    stub,
    appListFile,
    e2eListFile,
    compiledSourceCount: compiledSources.length,
  };
}

function runRatchet(
  baselineText,
  errors,
  args = [],
  {
    omitSourcePrefix = '',
    e2eFiles = ALL_E2E_SOURCES.length - 1,
    e2eErrors = 0,
    stripeFiles = 5,
    stripeErrors = 0,
    supabaseClientFiles = 1,
    supabaseClientErrors = 0,
    novelErrors = 0,
    unparseableErrors = 0,
    addSourceSymlink = false,
    typedSourceOmission = '',
    fatalAfterDiagnostic = 0,
    appDiagnosticExit = 1,
    identityBaselineText,
    omitE2eFile = '',
    addE2eReplacement = false,
  } = {},
) {
  const resolvedIdentityBaseline = identityBaselineText === undefined
    ? identityBaselineForScalar(baselineText)
    : identityBaselineText;
  const { root, appListFile, e2eListFile, compiledSourceCount } = harness(
    baselineText,
    resolvedIdentityBaseline,
    {
      omitSourcePrefix,
      addSourceSymlink,
      typedSourceOmission,
      e2eFiles,
      omitE2eFile,
      addE2eReplacement,
    },
  );
  const argv = [join(root, 'scripts', 'portal-typecheck-ratchet.sh'), ...args];
  try {
    const stdout = execFileSync('bash', argv, {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${join(root, 'bin')}:${process.env.PATH ?? ''}`,
        STUB_ERRORS: String(errors),
        STUB_APP_LIST_FILE: appListFile,
        STUB_E2E_LIST_FILE: e2eListFile,
        STUB_E2E_ERRORS: String(e2eErrors),
        STUB_STRIPE_FILES: String(stripeFiles),
        STUB_STRIPE_ERRORS: String(stripeErrors),
        STUB_SUPABASE_CLIENT_FILES: String(supabaseClientFiles),
        STUB_SUPABASE_CLIENT_ERRORS: String(supabaseClientErrors),
        STUB_NOVEL_ERRORS: String(novelErrors),
        STUB_UNPARSEABLE_ERRORS: String(unparseableErrors),
        STUB_FATAL_AFTER_DIAGNOSTIC: String(fatalAfterDiagnostic),
        STUB_APP_DIAGNOSTIC_EXIT: String(appDiagnosticExit),
        STUB_BUILDINFO_LOG: join(root, 'buildinfo-path.txt'),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { status: 0, out: stdout, root, compiledSourceCount };
  } catch (error) {
    return {
      status: error.status ?? 1,
      out: `${error.stdout ?? ''}${error.stderr ?? ''}`,
      root,
      compiledSourceCount,
    };
  }
}

test('G6.2 portal ratchet clean, planted diagnostic regression, restored clean', (t) => {
  const results = [];
  t.after(() => {
    for (const result of results) rmSync(result.root, { recursive: true, force: true });
  });
  for (const errors of [1, 2, 1]) results.push(runRatchet('1\n', errors));
  assert.equal(results[0].status, 0, results[0].out);
  assert.equal(results[1].status, 1, results[1].out);
  assert.match(results[1].out, /FAIL: error count rose 1 -> 2/);
  assert.equal(results[2].status, 0, results[2].out);
  t.diagnostic('G6.2 portal-typecheck: clean rc=0; planted rc=1; restored rc=0; FAIL: error count rose 1 -> 2. New errors (vs baseline):');
});

test('a missing baseline fails instead of becoming a 999999 ceiling', () => {
  const result = runRatchet(null, 9999);
  assert.notEqual(result.status, 0, `a missing baseline passed the ratchet:\n${result.out}`);
  assert.ok(!/^PASS$/m.test(result.out), result.out);
});

test('a baseline carrying a provenance comment still gates', () => {
  const result = runRatchet('# R121 provenance: mass shim refactor\n2499\n', 9999);
  assert.notEqual(
    result.status,
    0,
    `9999 errors passed against a commented baseline of 2499:\n${result.out}`,
  );
  assert.ok(!/integer expression expected/.test(result.out), result.out);
});

test('a commented baseline is still honoured when the count is below it', () => {
  const result = runRatchet('# reviewed\n2499\n# drive down only\n', 100);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /baseline 2499/);
});

test('a rise over a plain baseline fails', () => {
  const result = runRatchet('2499\n', 9999);
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /error count rose/);
});

test('a missing or garbled diagnostic identity baseline fails closed', () => {
  for (const identityBaselineText of [
    null,
    '42\n',
    '# portal-typecheck-diagnostics-v1\nnot-a-record\n',
  ]) {
    const result = runRatchet('2\n', 1, [], { identityBaselineText });
    assert.notEqual(result.status, 0, result.out);
    assert.match(result.out, /diagnostic-identity ratchet rejected/);
  }
});

test('a diagnostic baseline whose total disagrees with the scalar fails closed', () => {
  const identityBaselineText = identityBaselineForScalar('1\n');
  const result = runRatchet('2\n', 1, [], { identityBaselineText });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /diagnostic baseline totals 1, scalar baseline is 2/);
});

test('a shell/parser diagnostic-count mismatch fails closed', () => {
  const result = runRatchet('1\n', 1, [], { unparseableErrors: 1 });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /diagnostic parser found 0, shell counted 1/);
});

test('a novel identity swap fails at equal and lower totals without changing either baseline', () => {
  for (const { baseline, errors } of [
    { baseline: '2\n', errors: 2 },
    { baseline: '3\n', errors: 2 },
  ]) {
    const identityBaseline = identityBaselineForScalar(baseline);
    const result = runRatchet(baseline, errors, [], { novelErrors: 1 });
    assert.notEqual(result.status, 0, result.out);
    assert.match(result.out, /new diagnostic identity\/multiplicity violation/);
    assert.match(result.out, /apps\/portal\/src\/new-production\.ts TS2305/);
    const scalarAfter = execFileSync(
      'cat',
      [join(result.root, 'apps', 'portal', '.typecheck-baseline')],
      { encoding: 'utf8' },
    );
    const identityAfter = execFileSync(
      'cat',
      [join(result.root, 'apps', 'portal', '.typecheck-diagnostics-baseline')],
      { encoding: 'utf8' },
    );
    assert.equal(scalarAfter, baseline);
    assert.equal(identityAfter, identityBaseline);
  }
});

test('omitting an error-bearing subtree above 5,000 files blocks tightening both baselines', () => {
  const scalarBaseline = '2\n';
  const identityBaseline = serializeBaseline(
    diagnosticMultiset(parseTscDiagnostics(`${LEGACY_DIAGNOSTIC}\n${FEE_DIAGNOSTIC}`)),
  );
  const result = runRatchet(scalarBaseline, 1, ['--update'], {
    identityBaselineText: identityBaseline,
    omitSourcePrefix: 'src/components/fees/',
  });
  assert.ok(result.compiledSourceCount > 5000, String(result.compiledSourceCount));
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /portal application compilation surface changed/);
  assert.match(result.out, /omitted \d+ eligible source file/);
  assert.match(result.out, /apps\/portal\/src\/components\/fees\//);
  const scalarAfter = execFileSync(
    'cat',
    [join(result.root, 'apps', 'portal', '.typecheck-baseline')],
    { encoding: 'utf8' },
  );
  const identityAfter = execFileSync(
    'cat',
    [join(result.root, 'apps', 'portal', '.typecheck-diagnostics-baseline')],
    { encoding: 'utf8' },
  );
  assert.equal(scalarAfter, scalarBaseline);
  assert.equal(identityAfter, identityBaseline);
});

test('a symlinked portal source cannot escape the exact compilation inventory', () => {
  const scalarBaseline = '1\n';
  const identityBaseline = identityBaselineForScalar(scalarBaseline);
  const result = runRatchet(scalarBaseline, 1, ['--update'], {
    identityBaselineText: identityBaseline,
    addSourceSymlink: true,
  });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /forbidden symlink/);
  assert.equal(
    execFileSync(
      'cat',
      [join(result.root, 'apps', 'portal', '.typecheck-baseline')],
      { encoding: 'utf8' },
    ),
    scalarBaseline,
  );
  assert.equal(
    execFileSync(
      'cat',
      [join(result.root, 'apps', 'portal', '.typecheck-diagnostics-baseline')],
      { encoding: 'utf8' },
    ),
    identityBaseline,
  );
});

test('mts/cts and declaration variants are exact members of the app program', () => {
  const clean = runRatchet('1\n', 1);
  assert.equal(clean.status, 0, clean.out);
  for (const extension of ['.mts', '.cts', '.d.mts', '.d.cts']) {
    const omitted = runRatchet('1\n', 1, [], {
      typedSourceOmission: extension,
    });
    assert.notEqual(omitted.status, 0, omitted.out);
    assert.match(omitted.out, /portal application compilation surface changed/);
    assert.match(omitted.out, new RegExp(`membership-clean.*${extension.replaceAll('.', '\\.')}`));
  }
});

test('the app tsc compile writes build-info outside apps/portal/node_modules', () => {
  const result = runRatchet('1\n', 1);
  assert.equal(result.status, 0, result.out);
  const logged = readFileSync(join(result.root, 'buildinfo-path.txt'), 'utf8').trim();
  assert.match(logged, /\.tsbuildinfo$/);
  assert.ok(!logged.includes('node_modules'), logged);
  assert.ok(!logged.startsWith(result.root), logged);
});

test('a fatal compiler termination after one allowed diagnostic cannot borrow a second list run', () => {
  const scalarBaseline = '1\n';
  const identityBaseline = identityBaselineForScalar(scalarBaseline);
  const result = runRatchet(scalarBaseline, 1, ['--update'], {
    identityBaselineText: identityBaseline,
    fatalAfterDiagnostic: 137,
  });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /terminated abnormally \(exit 137\)/);
  assert.equal(
    execFileSync('cat', [join(result.root, 'apps', 'portal', '.typecheck-baseline')], {
      encoding: 'utf8',
    }),
    scalarBaseline,
  );
  assert.equal(
    execFileSync(
      'cat',
      [join(result.root, 'apps', 'portal', '.typecheck-diagnostics-baseline')],
      { encoding: 'utf8' },
    ),
    identityBaseline,
  );
});

test('a cold composite no-emit compile may return output-generated with diagnostics', () => {
  const scalarBaseline = '1\n';
  const identityBaseline = identityBaselineForScalar(scalarBaseline);
  const result = runRatchet(scalarBaseline, 1, ['--update'], {
    appDiagnosticExit: 2,
    identityBaselineText: identityBaseline,
  });
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /baseline unchanged -> 1/);
  assert.equal(
    execFileSync('cat', [join(result.root, 'apps', 'portal', '.typecheck-baseline')], {
      encoding: 'utf8',
    }),
    scalarBaseline,
  );
  assert.equal(
    execFileSync(
      'cat',
      [join(result.root, 'apps', 'portal', '.typecheck-diagnostics-baseline')],
      { encoding: 'utf8' },
    ),
    identityBaseline,
  );
});

test('a diagnostic exit without a parsed diagnostic still fails closed', () => {
  const result = runRatchet('0\n', 0, [], { fatalAfterDiagnostic: 2 });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /exit\/diagnostic transcript is inconsistent \(exit 2, 0 parsed errors\)/);
  assert.ok(!/^PASS$/m.test(result.out), result.out);
});

test('an omitted E2E source fails exact membership', () => {
  // Omit exactly one non-config E2E source from the live inventory (which also
  // holds playwright.config.ts), so the count follows every added E2E file.
  const total = ALL_E2E_SOURCES.length;
  const result = runRatchet('2499\n', 100, [], { e2eFiles: total - 2 });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, new RegExp(`portal E2E membership is ${total - 1}/${total} expected`));
  assert.match(result.out, /omitted 1 eligible E2E\/config file/);
});

test('an added E2E source cannot compensate for omitting an existing verdict file', () => {
  const result = runRatchet('2499\n', 100, [], {
    omitE2eFile: 'apps/portal/e2e/tenant-isolation-verdict.ts',
    addE2eReplacement: true,
  });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /portal E2E\/config compilation surface changed/);
  assert.match(result.out, /tenant-isolation-verdict\.ts/);
});

test('an E2E semantic type error fails the ratchet', () => {
  const result = runRatchet('2499\n', 100, [], { e2eErrors: 1 });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /portal E2E\/config typecheck failed/);
});

test('a Stripe contract program below the five-file surface floor fails', () => {
  const result = runRatchet('2499\n', 100, [], { stripeFiles: 4 });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /compiled only 4 portal\/Stripe contract files/);
});

test('a Stripe cross-surface semantic type error fails the ratchet', () => {
  const result = runRatchet('2499\n', 100, [], { stripeErrors: 1 });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /portal\/Stripe cross-surface typecheck failed/);
});

test('a type error in the dedicated generated Supabase client program fails the ratchet', () => {
  const result = runRatchet('2499\n', 100, [], { supabaseClientErrors: 1 });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /generated Supabase client typecheck failed/);
});

test('a dedicated Supabase client program that no longer compiles the client fails', () => {
  const result = runRatchet('2499\n', 100, [], { supabaseClientFiles: 0 });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /did not compile apps\/portal\/src\/integrations\/supabase\/client\.ts/);
});

test('a garbled baseline fails rather than falling through to PASS', () => {
  for (const text of ['', '# comment only\n', '2499\n2500\n', 'two thousand\n', '-1\n']) {
    const result = runRatchet(text, 9999);
    assert.notEqual(
      result.status,
      0,
      `baseline ${JSON.stringify(text)} passed the ratchet:\n${result.out}`,
    );
  }
});

test('--update rewrites the number and keeps the provenance comments', () => {
  const result = runRatchet('# reviewed widening\n2499\n', 42, ['--update']);
  assert.equal(result.status, 0, result.out);
  const written = execFileSync('cat', [join(result.root, 'apps', 'portal', '.typecheck-baseline')], {
    encoding: 'utf8',
  });
  assert.match(written, /^42$/m);
  assert.match(written, /# reviewed widening/);
  const identities = execFileSync(
    'cat',
    [join(result.root, 'apps', 'portal', '.typecheck-diagnostics-baseline')],
    { encoding: 'utf8' },
  );
  assert.equal(multisetTotal(parseBaseline(identities)), 42);
});

test('--update refuses to raise the baseline and leaves it byte-for-byte unchanged', () => {
  const baseline = '# reviewed ceiling\n42\n# tighten only\n';
  const result = runRatchet(baseline, 43, ['--update']);
  assert.notEqual(result.status, 0, `an upward baseline update passed:\n${result.out}`);
  assert.match(result.out, /error count rose 42 -> 43/);
  const written = execFileSync('cat', [join(result.root, 'apps', 'portal', '.typecheck-baseline')], {
    encoding: 'utf8',
  });
  assert.equal(written, baseline);
  const identities = execFileSync(
    'cat',
    [join(result.root, 'apps', 'portal', '.typecheck-diagnostics-baseline')],
    { encoding: 'utf8' },
  );
  assert.equal(identities, identityBaselineForScalar(baseline));
});

test('--update at the existing count is a byte-for-byte no-op', () => {
  const baseline = '# reviewed ceiling\n42\n# preserve this layout\n';
  const result = runRatchet(baseline, 42, ['--update']);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /baseline unchanged -> 42/);
  const written = execFileSync('cat', [join(result.root, 'apps', 'portal', '.typecheck-baseline')], {
    encoding: 'utf8',
  });
  assert.equal(written, baseline);
  const identities = execFileSync(
    'cat',
    [join(result.root, 'apps', 'portal', '.typecheck-diagnostics-baseline')],
    { encoding: 'utf8' },
  );
  assert.equal(identities, identityBaselineForScalar(baseline));
});

test('the checked-in portal baseline parses under the shared scalar parser', () => {
  const out = execFileSync('python3', [PARSER, 'apps/portal/.typecheck-baseline'], {
    encoding: 'utf8',
  });
  assert.match(out.trim(), /^\d+$/);
});
