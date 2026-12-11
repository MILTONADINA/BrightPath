#!/usr/bin/env node
/**
 * INV-VERIFY-001 — a gate MUST be proven able to fail.
 *
 * The clause is a process obligation ("break the thing it guards, watch it
 * fail") and most of it stays human. The mechanical half is its own falsifier:
 * "a gate whose enforcement branch has never been exercised". This repository
 * already writes that proof as `--selftest`: a table of hostile mutation cases
 * the checker classifies before it certifies the real tree. A gate that runs
 * such a checker WITHOUT its selftest is a gate whose detector has never been
 * observed firing — the exact shape gate `[16]` was in while its own comment
 * said the scanner "selftests itself before it certifies".
 *
 * Two rules, both decidable from `scripts/ci-local-gates.sh`:
 *
 *   1. ORDER — the FIRST invocation of a mutation-provable checker in the gate
 *      battery must carry `--selftest`. A selftest that runs after the plain
 *      run proves the detector on a tree that has already certified itself.
 *   2. REACHABILITY — an invocation may not mask the exit status (`|| true`,
 *      `|| :`, `|| tee`, `| tee`). A masked gate can report FAIL and still let
 *      the battery continue to "GATES: ALL PASS"; its enforcement branch is
 *      never exercised.
 *
 * The checker itself honours INV-VERIFY-002: it asserts a floor of gate blocks,
 * invocations and mutation-provable checkers, so a renamed or reflowed gate
 * script fails instead of scanning nothing and passing.
 *
 * Usage:
 *   node scripts/check-gate-mutation-proofs.mjs
 *   node scripts/check-gate-mutation-proofs.mjs --selftest
 *   node scripts/check-gate-mutation-proofs.mjs --gate-script <path>
 *   node scripts/check-gate-mutation-proofs.mjs --list-unproven
 *
 * `--list-unproven` is a read-only inventory (preflight G6.2): it prints every
 * checker invocation whose script has no `--selftest`, i.e. the invocations a
 * revert-fail/restore-pass proof must cover some other way. It certifies
 * nothing and always exits 0 when the gate script parses.
 */
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GATE_SCRIPT = 'scripts/ci-local-gates.sh';

/** Floors, not scans: a reflowed or renamed gate script fails here. */
const MIN_GATES = 80;
const MIN_INVOCATIONS = 80;
const MIN_MUTATION_PROOFS = 30;

const GATE_MARKER = /hr;\s*echo\s+"\[([^\]]+)\]/g;
const SEGMENT = /[^\n&;]+/g;
// A command segment that runs a checker script: whichever shell, whatever
// leading `if !`/env assignment, and whatever arguments follow.
const RUNNER =
  /^(?:if\s+!?\s*)?(?:env\s+[A-Za-z_][A-Za-z0-9_]*=\S+\s+)*(?:node|sh|bash|python3?)\s+(scripts\/[A-Za-z0-9_./-]+\.(?:mjs|js|cjs|sh|py))\b([^\n]*)$/;
const NOT_A_COMMAND = /^(?:echo|printf|#|:)\b/;
const SHELL_NOOP = /^(?:then|elif|else|fi|done|esac|\}|do)\b/;
/** The mutation-proof flag, in either spelling a checker parses. */
const SELFTEST_FLAG = /--self-?test\b/;
/** `|| true`, `|| :`, `|| echo ...`, `| tee ...` all discard the exit status. */
const MASKED = /\|\|\s*(?:true|:|echo\b)|(?<!\|)\|\s*tee\b/;

/**
 * A script can prove it is able to fail when it parses a `--selftest` flag:
 * the flag alone is not enough — `scripts/run-migration-regression-gate.sh`
 * mentions `--selftest` only because it CALLS other runners with it. A Python
 * argparse declaration of the option counts as parsing it. The hyphenated
 * spelling `--self-test` (scripts/masterpiece/loop.py) is the same flag.
 */
export function looksLikeSelftestHost(source) {
  // An argparse option declaration parses the flag too: argparse reads the
  // process arguments itself, so the source need not name `sys.argv`.
  if (/\.add_argument\(\s*['"]--self-?test['"]/.test(source)) return true;
  return SELFTEST_FLAG.test(source) && /(?:process\.argv|sys\.argv|"?\$@"?|\$1\b)/.test(source);
}

/**
 * Gate scripts that ARE mutation proofs rather than detectors: each runs the
 * control it guards against hostile inputs and exits non-zero when the control
 * stops refusing them, so a separate `--selftest` would prove nothing more.
 * The list is closed and exact: a script counts only while its path is named
 * here, its file name is a Python test file (`test-*.py` / `test_*.py`), it is
 * invoked with no arguments, and it still contains the assertion text recorded
 * as its evidence. An entry that no gate runs, or whose evidence is gone, is a
 * failure, so the list cannot outlive the suites it names.
 */
export const PROOF_SUITES = Object.freeze([
  Object.freeze({
    script: 'scripts/test-branch-graph-recurrence.py',
    evidence: 'expected refusal containing',
    reason:
      'runs the shipped branch-protection verifier on squashed and skipped main/dev merge graphs ' +
      'and fails unless each one is refused',
  }),
  Object.freeze({
    script: 'scripts/test_brightpath_semgrep_rules.py',
    evidence: 'mutation survived the behavior oracle',
    reason:
      'disables each BrightPath Semgrep rule in turn and fails unless its behavior oracle catches the removal',
  }),
]);

const PROOF_SUITE_FILE = /(?:^|\/)test[-_][A-Za-z0-9_-]+\.py$/;

/** True when `source` at `script` is a listed proof suite that still carries its evidence. */
export function isProofSuite(script, source, suites = PROOF_SUITES) {
  const entry = suites.find((suite) => suite.script === script);
  return Boolean(
    entry && PROOF_SUITE_FILE.test(script) && typeof source === 'string' && source.includes(entry.evidence),
  );
}

/** Listed proof suites that the gate script never runs with no arguments. */
export function staleProofSuites(gateText, suites = PROOF_SUITES) {
  const { invocations } = gateInvocations(gateText);
  return suites.filter(
    (suite) => !invocations.some((item) => item.script === suite.script && item.args.trim() === ''),
  );
}

/** Gate blocks in order: `{ id, start }`. */
export function gateBlocks(gateText) {
  const joined = gateText.replace(/\\\n/g, ' ');
  const blocks = [];
  for (const match of joined.matchAll(GATE_MARKER)) blocks.push({ id: match[1], start: match.index });
  return { joined, blocks };
}

function gateOf(blocks, position) {
  let id = '<before any gate>';
  for (const block of blocks) {
    if (block.start <= position) id = block.id;
    else break;
  }
  return id;
}

/** Every checker invocation in the gate script, in order, tagged with its gate. */
export function gateInvocations(gateText) {
  const { joined, blocks } = gateBlocks(gateText);
  const found = [];
  for (const segment of joined.matchAll(SEGMENT)) {
    const text = segment[0];
    const trimmed = text.trim();
    if (trimmed === '' || NOT_A_COMMAND.test(trimmed) || SHELL_NOOP.test(trimmed)) continue;
    const match = RUNNER.exec(trimmed);
    if (!match) continue;
    found.push({
      script: match[1],
      args: match[2],
      gate: gateOf(blocks, segment.index),
      order: segment.index,
    });
  }
  return { invocations: found, gateCount: blocks.length };
}

/**
 * Findings for one gate script. `supportsSelftest(path)` returns true/false for
 * a checker, or throws when the script cannot be read (a missing gate input is
 * a failure, never a clean scan).
 */
export function analyze(gateText, supportsSelftest) {
  const { invocations, gateCount } = gateInvocations(gateText);
  const findings = [];
  const first = new Map();
  for (const invocation of invocations) {
    if (!first.has(invocation.script)) first.set(invocation.script, invocation);
    if (MASKED.test(invocation.args)) {
      findings.push({
        gate: invocation.gate,
        script: invocation.script,
        reason: `its exit status is discarded ("${invocation.args.trim()}") so a failure can still reach "GATES: ALL PASS"`,
      });
    }
  }
  let mutationProofs = 0;
  for (const [script, invocation] of first) {
    const supports = supportsSelftest(script);
    if (!supports) continue;
    mutationProofs += 1;
    if (!SELFTEST_FLAG.test(invocation.args)) {
      findings.push({
        gate: invocation.gate,
        script,
        reason:
          'its mutation proof never runs in the gate battery, so the detector has not been ' +
          'observed failing (INV-VERIFY-001)',
      });
    }
  }
  return { findings, gateCount, invocationCount: invocations.length, mutationProofs };
}

/**
 * Invocations whose checker has no in-gate mutation proof (`--selftest`).
 * `provesItself(script)` marks a listed proof suite; it applies only to a bare
 * invocation, so the same file run with arguments is still unproven.
 */
export function unprovenInvocations(gateText, supportsSelftest, provesItself = () => false) {
  const { invocations } = gateInvocations(gateText);
  return invocations.filter(
    (invocation) =>
      !supportsSelftest(invocation.script) &&
      !(invocation.args.trim() === '' && provesItself(invocation.script)),
  );
}

function supportsSelftestInRepo(script) {
  const path = resolve(REPO_ROOT, script);
  try {
    return looksLikeSelftestHost(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`cannot read gate checker ${script}: ${error.message}`);
  }
}

function provesItselfInRepo(script) {
  if (!PROOF_SUITES.some((suite) => suite.script === script)) return false;
  try {
    return isProofSuite(script, readFileSync(resolve(REPO_ROOT, script), 'utf8'));
  } catch {
    return false;
  }
}

const SELFTEST_GATE = `#!/usr/bin/env bash
set -u
fail=0
hr() { echo "---"; }
hr; echo "[1] Checker with a mutation proof must run it FIRST."
node scripts/probe-selftest.mjs --selftest && node scripts/probe-selftest.mjs
[ $? -ne 0 ] && fail=1
hr; echo "[2] Downstream gate may reuse the already-proven checker."
sh scripts/probe-selftest.mjs 2>&1
[ $? -ne 0 ] && fail=1
hr; echo "[3] A checker without a mutation proof is not required to have one."
node scripts/probe-plain.mjs
[ $? -ne 0 ] && fail=1
hr; echo "[4] Documentation that names a checker is not an invocation."
echo "     run: node scripts/probe-selftest.mjs --list"
`;

const PROBE_SELFTEST = `#!/usr/bin/env node
if (process.argv.includes('--selftest')) process.exit(0);
process.exit(0);
`;

const PROBE_HYPHEN = `import argparse
parser = argparse.ArgumentParser()
parser.add_argument("--self-test", action="store_true")
`;

const PROBE_SUITE = `# hostile cases
raise AssertionError(f'{label}: expected refusal containing {expected}')
`;

const PROBE_PLAIN = `#!/usr/bin/env node
console.log('no mutation suite here');
`;

const SELFTEST_CASES = [
  {
    name: 'a selftest-capable checker runs its proof before it certifies',
    text: SELFTEST_GATE,
    expected: [],
  },
  {
    name: 'a gate that never runs the mutation proof is a finding',
    text: 'hr; echo "[16] Scanner."\nnode scripts/probe-selftest.mjs supabase/migrations\n[ $? -ne 0 ] && fail=1\n',
    expected: [/mutation proof never runs.*INV-VERIFY-001/],
  },
  {
    name: 'a proof that only runs AFTER the plain run is a finding',
    text: 'hr; echo "[9] Late proof."\nnode scripts/probe-selftest.mjs && node scripts/probe-selftest.mjs --selftest\n',
    expected: [/mutation proof never runs/],
  },
  {
    name: 'a masked failure is a finding',
    text: 'hr; echo "[8] Masked."\nnode scripts/probe-selftest.mjs --selftest && node scripts/probe-selftest.mjs || true\n',
    expected: [/exit status is discarded/],
  },
  {
    name: 'piping a checker through tee discards its status',
    text: 'hr; echo "[8b] Tee."\nnode scripts/probe-selftest.mjs --selftest | tee /tmp/probe.log\n',
    expected: [/exit status is discarded/],
  },
  {
    name: 'a checker with no mutation suite is exempt',
    text: 'hr; echo "[3] Plain."\nnode scripts/probe-plain.mjs\n',
    expected: [],
  },
  {
    name: 'the hyphenated --self-test spelling is a proof when it runs first',
    text: 'hr; echo "[48] Loop."\npython3 scripts/probe_hyphen.py --self-test\npython3 scripts/probe_hyphen.py status\n',
    expected: [],
  },
  {
    name: 'a hyphenated --self-test host whose proof never runs is a finding',
    text: 'hr; echo "[48] Loop."\npython3 scripts/probe_hyphen.py status\n',
    expected: [/mutation proof never runs/],
  },
  {
    name: 'an unreadable checker fails closed',
    text: 'hr; echo "[4] Missing."\nnode scripts/probe-absent.mjs\n',
    expected: [/cannot read gate checker/],
  },
];

function runSelftest() {
  const failures = [];
  let passed = 0;
  const supports = (script) => {
    if (script.endsWith('probe-selftest.mjs')) return looksLikeSelftestHost(PROBE_SELFTEST);
    if (script.endsWith('probe-plain.mjs')) return looksLikeSelftestHost(PROBE_PLAIN);
    if (script.endsWith('probe_hyphen.py')) return looksLikeSelftestHost(PROBE_HYPHEN);
    if (/test[-_]probe|probe-suite/.test(script)) return looksLikeSelftestHost(PROBE_SUITE);
    throw new Error(`cannot read gate checker ${script}: ENOENT`);
  };
  for (const testCase of SELFTEST_CASES) {
    let text;
    try {
      const result = analyze(testCase.text, supports);
      text = result.findings.map((finding) => `${finding.gate} ${finding.script}: ${finding.reason}`).join('\n');
    } catch (error) {
      text = error.message;
    }
    const matched = testCase.expected.filter((pattern) => pattern.test(text)).length;
    if (matched !== testCase.expected.length) {
      failures.push(`${testCase.name}: expected ${testCase.expected.join(' + ')} — got "${text || 'no finding'}"`);
    } else if (testCase.expected.length === 0 && text !== '') {
      failures.push(`${testCase.name}: unexpected finding "${text}"`);
    } else {
      passed += 1;
    }
  }
  const unproven = unprovenInvocations(SELFTEST_GATE, supports).map((item) => `${item.gate} ${item.script}`);
  if (unproven.length !== 1 || unproven[0] !== '3 scripts/probe-plain.mjs') {
    failures.push(`the unproven inventory is wrong: expected ["3 scripts/probe-plain.mjs"], got ${JSON.stringify(unproven)}`);
  } else {
    passed += 1;
  }
  const suiteList = [{ script: 'scripts/test-probe.py', evidence: 'expected refusal containing', reason: 'fixture' }];
  const suiteSources = {
    'scripts/test-probe.py': PROBE_SUITE,
    'scripts/test-probe-copy.py': PROBE_SUITE,
    'scripts/probe-suite.py': PROBE_SUITE,
  };
  const provesItself = (script) => isProofSuite(script, suiteSources[script], suiteList);
  const suiteGate =
    'hr; echo "[30] Suites."\npython3 scripts/test-probe.py\npython3 scripts/test-probe.py --only one\n' +
    'python3 scripts/test-probe-copy.py\n';
  const suiteUnproven = unprovenInvocations(suiteGate, supports, provesItself).map(
    (item) => `${item.script}${item.args.trimEnd()}`,
  );
  const expectedSuiteUnproven = ['scripts/test-probe.py --only one', 'scripts/test-probe-copy.py'];
  if (JSON.stringify(suiteUnproven) !== JSON.stringify(expectedSuiteUnproven)) {
    failures.push(
      `a proof-suite exemption leaked: expected ${JSON.stringify(expectedSuiteUnproven)} unproven, got ` +
        JSON.stringify(suiteUnproven),
    );
  } else {
    passed += 1;
  }
  const notATestFile = [{ script: 'scripts/probe-suite.py', evidence: 'expected refusal containing', reason: 'x' }];
  if (isProofSuite('scripts/probe-suite.py', PROBE_SUITE, notATestFile)) {
    failures.push('a listed checker that is not a test file was treated as a proof suite');
  } else if (isProofSuite('scripts/test-probe.py', '# hostile cases removed\n', suiteList)) {
    failures.push('a listed proof suite without its evidence was treated as a proof suite');
  } else if (staleProofSuites('hr; echo "[30] Gone."\npython3 scripts/other.py\n', suiteList).length !== 1) {
    failures.push('a listed proof suite that no gate runs was not reported as stale');
  } else {
    passed += 1;
  }
  const { findings, gateCount, mutationProofs } = analyze(SELFTEST_GATE, supports);
  if (findings.length > 0 || gateCount !== 4 || mutationProofs !== 1) {
    failures.push(
      `the clean fixture did not classify cleanly (gates ${gateCount}, proofs ${mutationProofs}, ` +
        `findings ${findings.length})`,
    );
  } else {
    passed += 1;
  }
  if (failures.length > 0) {
    console.log(`FAIL: INV-VERIFY-001 self-test (${failures.length} case(s))`);
    for (const failure of failures) console.log(`  ${failure}`);
    return 1;
  }
  console.log(
    `PASS: INV-VERIFY-001 self-test — ${passed} cases (missing proof, proof after the plain run, masked ` +
      'status, piped status, exempt checker, unreadable checker, documentation vs invocation, ' +
      'unproven inventory, hyphenated flag, proof-suite exemption bounds) behave',
  );
  return 0;
}

function listUnproven(gateText) {
  let unproven;
  let total;
  try {
    unproven = unprovenInvocations(gateText, supportsSelftestInRepo, provesItselfInRepo);
    total = gateInvocations(gateText).invocations.length;
  } catch (error) {
    console.log(`FAIL: ${error.message}`);
    return 1;
  }
  for (const item of unproven) console.log(`gate [${item.gate}] ${item.script}${item.args.trimEnd()}`);
  const scripts = new Set(unproven.map((item) => item.script)).size;
  console.log(
    `INVENTORY: INV-VERIFY-001 — ${unproven.length} of ${total} checker invocations (${scripts} scripts) ` +
      `have no in-gate mutation proof (--selftest); ${PROOF_SUITES.length} listed proof suites prove themselves`,
  );
  return 0;
}

function main(argv) {
  if (argv.includes('--selftest')) return runSelftest();
  const flag = argv.indexOf('--gate-script');
  const gatePath = flag >= 0 && argv[flag + 1] ? resolve(argv[flag + 1]) : resolve(REPO_ROOT, GATE_SCRIPT);
  let gateText;
  try {
    gateText = readFileSync(gatePath, 'utf8');
  } catch (error) {
    console.log(`FAIL: cannot read ${relative(REPO_ROOT, gatePath)}: ${error.message}`);
    return 1;
  }
  if (argv.includes('--list-unproven')) return listUnproven(gateText);
  let result;
  try {
    result = analyze(gateText, supportsSelftestInRepo);
  } catch (error) {
    console.log(`FAIL: ${error.message}`);
    return 1;
  }
  const problems = [];
  if (result.gateCount < MIN_GATES) {
    problems.push(`parsed only ${result.gateCount} gate blocks (floor ${MIN_GATES}); the gate script reflowed`);
  }
  if (result.invocationCount < MIN_INVOCATIONS) {
    problems.push(`parsed only ${result.invocationCount} checker invocations (floor ${MIN_INVOCATIONS})`);
  }
  for (const suite of staleProofSuites(gateText)) {
    problems.push(`listed proof suite ${suite.script} is not run bare by any gate; remove its PROOF_SUITES entry`);
  }
  for (const suite of PROOF_SUITES) {
    if (!provesItselfInRepo(suite.script)) {
      problems.push(`listed proof suite ${suite.script} no longer carries its evidence "${suite.evidence}"`);
    }
  }
  if (result.mutationProofs < MIN_MUTATION_PROOFS) {
    problems.push(
      `recognised only ${result.mutationProofs} mutation-provable checkers (floor ${MIN_MUTATION_PROOFS}); ` +
        'the selftest flag parser moved',
    );
  }
  if (problems.length > 0 || result.findings.length > 0) {
    console.log('FAIL: INV-VERIFY-001 — a gate must be proven able to fail');
    for (const problem of problems) console.log(`  ${problem}`);
    for (const finding of result.findings) {
      console.log(`  gate [${finding.gate}] ${finding.script}: ${finding.reason}`);
    }
    return 1;
  }
  console.log(
    `PASS: INV-VERIFY-001 — ${result.gateCount} gates, ${result.invocationCount} checker invocations, ` +
      `${result.mutationProofs} mutation proofs run before the checkers they certify, no masked status`,
  );
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}

export { GATE_SCRIPT, MIN_GATES, MIN_INVOCATIONS, MIN_MUTATION_PROOFS, SELFTEST_CASES };
