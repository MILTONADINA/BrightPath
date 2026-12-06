#!/usr/bin/env node
/**
 * In-gate mutation proof for scripts/portal-typecheck-ratchet.sh
 * (INV-VERIFY-001, preflight G6.2). Invoked as
 *
 *     bash scripts/portal-typecheck-ratchet.sh --selftest
 *
 * The LIVE ratchet script (the exact file gate [9] is about to run) is copied
 * into a throw-away fixture repository together with its helpers, and executed
 * against a PATH-local `pnpm exec tsc` stub whose transcript each case
 * controls. The real apps/portal baselines are never read or written.
 *
 * Every case names the exit class AND the reason the ratchet must print, so a
 * check that still fails for some OTHER reason (e.g. the scalar comparison is
 * gone but the identity helper happens to catch the same growth) is a
 * misclassification, not a pass. Exit 1 if any case is misclassified.
 *
 * scripts/portal-typecheck-baseline.test.mjs remains the exhaustive behavioural
 * suite; this table is the small hostile/clean proof that runs before the gate
 * certifies the real tree.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HELPERS = [
  'scripts/semgrep-baseline.py',
  'scripts/portal-typecheck-diagnostics.mjs',
  'scripts/shrink-only-ratchet.mjs',
  'scripts/portal-typecheck-source-membership.mjs',
];
const APP_SOURCES = ['src/main.tsx', 'src/legacy.ts', 'src/new-production.ts'];
const REVIEWED_EXCEPTIONS = [
  'src/tests/webhooks/stripe-webhook.test.ts',
  'src/integrations/supabase/client.ts',
];
const E2E_SOURCES = ['e2e/smoke.spec.ts', 'playwright.config.ts'];
const STRIPE_CONTRACT = [
  'src/tests/webhooks/stripe-webhook.test.ts',
  '../../supabase/functions/stripe-webhook/tenant-signing-secret.ts',
  '../../supabase/functions/stripe-webhook/subscription-refund-coverage.ts',
  '../../supabase/functions/_shared/stripe-amount.ts',
  '../../supabase/functions/_shared/exact-money.ts',
];

const LEGACY = "src/legacy.ts(1,1): error TS2345: Argument of type 'a' is not assignable.";
const LEGACY_2 = "src/legacy.ts(9,1): error TS2345: Argument of type 'a' is not assignable.";
const NOVEL = "src/new-production.ts(1,1): error TS2305: Module has no exported member 'drifted'.";
const SYNTAX = "src/main.tsx(3,7): error TS1005: ';' expected.";
const NO_INPUTS = "error TS18003: No inputs were found in config file 'tsconfig.app.json'.";

/**
 * `pnpm exec tsc --pretty false -p <config> ...` stub. Only the app program is
 * case-controlled; the zero-error side programs list their exact surfaces.
 */
const STUB = `#!/bin/sh
case "$*" in
  "exec tsc --pretty false "*) shift 4 ;;
  *) echo "unexpected pnpm stub call: $*" >&2; exit 64 ;;
esac
config=""; list_only=0; previous=""
for arg in "$@"; do
  [ "$previous" = "-p" ] && config="$arg"
  [ "$arg" = "--listFilesOnly" ] && list_only=1
  previous="$arg"
done
case "$config" in
  tsconfig.app.json)
    cat "$STUB_DIR/app-diagnostics.txt"
    cat "$STUB_DIR/app-files.txt"
    exit "$(cat "$STUB_DIR/app-rc.txt")" ;;
  tsconfig.e2e.json) cat "$STUB_DIR/e2e-files.txt"; exit 0 ;;
  tsconfig.stripe-webhook.json) [ "$list_only" -eq 1 ] && cat "$STUB_DIR/stripe-files.txt"; exit 0 ;;
  tsconfig.supabase-client.json) [ "$list_only" -eq 1 ] && echo "$PWD/src/integrations/supabase/client.ts"; exit 0 ;;
esac
echo "unexpected tsc config: $config" >&2
exit 64
`;

/**
 * name, scalar baseline text (null = file absent), diagnostics the identity
 * baseline allows, transcript the app compile prints, files it lists, its exit
 * status, and the outcome the ratchet MUST produce.
 */
const CASES = [
  // ---- hostile: the ratchet MUST reject ------------------------------------
  { name: 'diagnostic count above the ratchet', scalar: '1\n', allowed: [LEGACY],
    transcript: [LEGACY, LEGACY_2], rc: 2, reject: /error count rose 1 -> 2/ },
  { name: 'new diagnostic identity swapped in at a flat count', scalar: '1\n', allowed: [LEGACY],
    transcript: [NOVEL], rc: 1, reject: /new diagnostic identity\/multiplicity violation/ },
  { name: 'vacuous run that checks 0 files', scalar: '0\n', allowed: [],
    transcript: [], files: [], rc: 0, reject: /compilation surface changed[\s\S]*omitted 3 eligible/ },
  { name: 'config read no inputs (TS18003) under a generous baseline', scalar: '5\n',
    allowed: [LEGACY, LEGACY, LEGACY, LEGACY, LEGACY], transcript: [NO_INPUTS], files: [], rc: 2,
    reject: /read no inputs/ },
  { name: 'tsc failed without parsing any diagnostic', scalar: '0\n', allowed: [],
    transcript: [], rc: 2, reject: /inconsistent \(exit 2, 0 parsed errors\)/ },
  { name: 'compiler crashed after an allowed diagnostic', scalar: '1\n', allowed: [LEGACY],
    transcript: [LEGACY], rc: 134, reject: /terminated abnormally \(exit 134\)/ },
  { name: 'syntax-class diagnostic under a generous baseline', scalar: '2\n', allowed: [LEGACY, SYNTAX],
    transcript: [SYNTAX], rc: 1, reject: /1 SYNTAX error/ },
  { name: 'missing scalar baseline', scalar: null, allowed: [],
    transcript: [], rc: 0, reject: /missing or is not exactly one numeric record/ },
  { name: 'non-numeric scalar baseline', scalar: 'lots\n', allowed: [],
    transcript: [], rc: 0, reject: /missing or is not exactly one numeric record/ },
  // ---- clean: the ratchet MUST accept ---------------------------------------
  { name: 'zero diagnostics at a zero baseline', scalar: '0\n', allowed: [],
    transcript: [], rc: 0, accept: /portal typecheck: 0 errors \(baseline 0/ },
  { name: 'count equal to the ratchet with the same identities', scalar: '# provenance\n2\n',
    allowed: [LEGACY, NOVEL], transcript: [NOVEL, LEGACY], rc: 2, accept: /portal typecheck: 2 errors \(baseline 2/ },
  { name: 'count below the ratchet', scalar: '2\n', allowed: [LEGACY, LEGACY_2],
    transcript: [LEGACY], rc: 1, accept: /Ratchet can tighten: 2 -> 1/ },
];

function fixture(root) {
  const portal = join(root, 'apps', 'portal');
  for (const file of [...APP_SOURCES, ...REVIEWED_EXCEPTIONS, ...E2E_SOURCES]) {
    mkdirSync(dirname(join(portal, file)), { recursive: true });
    writeFileSync(join(portal, file), 'export {};\n');
  }
  mkdirSync(join(root, 'scripts'));
  copyFileSync(resolve(REPO_ROOT, 'scripts/portal-typecheck-ratchet.sh'), join(root, 'scripts/portal-typecheck-ratchet.sh'));
  for (const helper of HELPERS) copyFileSync(resolve(REPO_ROOT, helper), join(root, helper));
  mkdirSync(join(root, 'bin'));
  writeFileSync(join(root, 'bin', 'pnpm'), STUB);
  chmodSync(join(root, 'bin', 'pnpm'), 0o755);
  mkdirSync(join(root, 'stub'));
  writeFileSync(join(root, 'stub', 'e2e-files.txt'), `${E2E_SOURCES.join('\n')}\n`);
  writeFileSync(join(root, 'stub', 'stripe-files.txt'),
    `${STRIPE_CONTRACT.map((file) => resolve(portal, file)).join('\n')}\n`);
  return portal;
}

async function runCase(root, portal, helper, testCase) {
  for (const name of ['.typecheck-baseline', '.typecheck-diagnostics-baseline']) {
    rmSync(join(portal, name), { force: true });
  }
  if (testCase.scalar !== null) writeFileSync(join(portal, '.typecheck-baseline'), testCase.scalar);
  const allowed = helper.parseTscDiagnostics(testCase.allowed.join('\n'));
  writeFileSync(join(portal, '.typecheck-diagnostics-baseline'),
    helper.serializeBaseline(helper.diagnosticMultiset(allowed)));
  const files = testCase.files ?? APP_SOURCES;
  writeFileSync(join(root, 'stub', 'app-diagnostics.txt'),
    testCase.transcript.length ? `${testCase.transcript.join('\n')}\n` : '');
  writeFileSync(join(root, 'stub', 'app-files.txt'), files.length ? `${files.join('\n')}\n` : '');
  writeFileSync(join(root, 'stub', 'app-rc.txt'), `${testCase.rc}\n`);
  const run = spawnSync('bash', [join(root, 'scripts/portal-typecheck-ratchet.sh')], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${join(root, 'bin')}:${process.env.PATH}`, STUB_DIR: join(root, 'stub') },
  });
  const output = `${run.stdout ?? ''}${run.stderr ?? ''}`;
  const rejected = run.status !== 0;
  const pattern = testCase.reject ?? testCase.accept;
  if (testCase.reject && !rejected) return `ACCEPTED a hostile tree (exit ${run.status})`;
  if (testCase.accept && (rejected || !/^PASS$/m.test(output))) return `REJECTED a clean tree (exit ${run.status})`;
  if (!pattern.test(output)) return `right exit class (${run.status}) but missing ${pattern}`;
  return null;
}

async function main() {
  const root = mkdtempSync(join(tmpdir(), 'portal-ratchet-selftest-'));
  try {
    const portal = fixture(root);
    // Build identity baselines with the fixture's copy so its own roots apply.
    const helper = await import(pathToFileURL(join(root, 'scripts/portal-typecheck-diagnostics.mjs')).href);
    const failures = [];
    for (const testCase of CASES) {
      const problem = await runCase(root, portal, helper, testCase);
      if (problem) failures.push(`${testCase.reject ? 'hostile' : 'clean'}: ${testCase.name}: ${problem}`);
    }
    const hostile = CASES.filter((testCase) => testCase.reject).length;
    if (failures.length > 0) {
      console.log(`FAIL: portal typecheck ratchet selftest misclassified ${failures.length} of ${CASES.length} case(s)`);
      for (const failure of failures) console.log(`  ${failure}`);
      return 1;
    }
    console.log(
      `PASS: portal typecheck ratchet selftest — ${hostile} hostile rejected, ` +
        `${CASES.length - hostile} clean accepted, each for the expected reason`,
    );
    return 0;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

process.exitCode = await main();
