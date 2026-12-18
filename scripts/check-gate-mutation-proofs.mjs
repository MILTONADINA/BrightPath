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
 * checker invocation with no in-gate mutation proof — no `--selftest`, no
 * `--self-test` run and no sibling suite (`<base>.test.mjs`, `test_<name>.py`)
 * executed by the gate script — i.e. the invocations a revert-fail/restore-pass
 * proof must still cover. It certifies nothing and always exits 0 when the
 * gate script parses.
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
/** `|| true`, `|| :`, `|| echo ...`, `| tee ...` all discard the exit status. */
const MASKED = /\|\|\s*(?:true|:|echo\b)|(?<!\|)\|\s*tee\b/;

/**
 * A script can prove it is able to fail when it parses a `--selftest` flag:
 * the flag alone is not enough — `scripts/run-migration-regression-gate.sh`
 * mentions `--selftest` only because it CALLS other runners with it.
 */
export function looksLikeSelftestHost(source) {
  return /--selftest/.test(source) && /(?:process\.argv|sys\.argv|"?\$@"?|\$1\b)/.test(source);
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
    if (!/--selftest\b/.test(invocation.args)) {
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
 * Mutation-proof suites a gate may run for a checker that has no `--selftest`
 * of its own: `<base>.test.{mjs,cjs,js}` beside it, or `test_<name>.py`.
 */
export function siblingSuites(script) {
  const slash = script.lastIndexOf('/');
  const dot = script.lastIndexOf('.');
  const base = script.slice(0, dot);
  const dir = script.slice(0, slash + 1);
  const name = script.slice(slash + 1, dot);
  return [`${base}.test.mjs`, `${base}.test.cjs`, `${base}.test.js`, `${dir}test_${name}.py`];
}

/** A command line that RUNS a test suite (not prose that names one). */
const SUITE_RUNNER =
  /^\s*(?:node_test_floor|python_test_floor|node\s+--test|python3?\s+(?:-B\s+)?-m\s+unittest)\b/;

/**
 * Preflight G6.2: how a checker invocation without `--selftest` is proven
 * elsewhere in the gate battery, or null. Credited: the same script run with
 * the hyphenated `--self-test` spelling, or a sibling suite (siblingSuites)
 * executed by a test-runner line of the gate script. A suite named only in an
 * `echo` or comment is not credited.
 */
export function otherMutationProof(gateText, invocations, invocation) {
  if (invocations.some((item) => item.script === invocation.script && /--self-test\b/.test(item.args))) {
    return 'runs its --self-test';
  }
  const runnerLines = gateText
    .replace(/\\\n/g, ' ')
    .split('\n')
    .filter((line) => SUITE_RUNNER.test(line));
  for (const suite of siblingSuites(invocation.script)) {
    if (runnerLines.some((line) => line.includes(suite))) return `suite ${suite} runs in the gate`;
  }
  return null;
}

/**
 * Invocations whose checker has no in-gate mutation proof: no `--selftest`,
 * no `--self-test` run, and no sibling suite executed by the gate script.
 */
export function unprovenInvocations(gateText, supportsSelftest) {
  const { invocations } = gateInvocations(gateText);
  return invocations.filter(
    (invocation) =>
      !supportsSelftest(invocation.script) && otherMutationProof(gateText, invocations, invocation) === null,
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

/** Preflight G6.2 inventory fixture: credited and uncredited proofs. */
const INVENTORY_GATE = `#!/usr/bin/env bash
hr; echo "[5] A checker proven by its sibling suite."
node_test_floor 'probe suite' scripts/probe-suite.test.mjs 3
[ $? -ne 0 ] && fail=1
node scripts/probe-suite.mjs
hr; echo "[6] The hyphenated self-test spelling."
python3 scripts/probe_hyphen.py --self-test
python3 scripts/probe_hyphen.py status
hr; echo "[7] A suite named only in prose proves nothing."
echo "     proof: node --test scripts/probe-prose.test.mjs"
node scripts/probe-prose.mjs
hr; echo "[8] A Python sibling suite on a continuation line."
python_test_floor 'probe py' 2 \\
  scripts/test_probe_py.py
python3 scripts/probe_py.py --check
hr; echo "[9] Another checker's suite does not prove this one."
node_test_floor 'other suite' scripts/probe-other.test.mjs 1
node scripts/probe-unrun.mjs
`;

const PROBE_SELFTEST = `#!/usr/bin/env node
if (process.argv.includes('--selftest')) process.exit(0);
process.exit(0);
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
  const inventory = unprovenInvocations(INVENTORY_GATE, () => false).map((item) => `${item.gate} ${item.script}`);
  if (JSON.stringify(inventory) !== JSON.stringify(['7 scripts/probe-prose.mjs', '9 scripts/probe-unrun.mjs'])) {
    failures.push(
      'the inventory credits a proof it should not, or misses one: expected ' +
        `["7 scripts/probe-prose.mjs","9 scripts/probe-unrun.mjs"], got ${JSON.stringify(inventory)}`,
    );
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
      'unproven inventory, sibling-suite and --self-test crediting) behave',
  );
  return 0;
}

function listUnproven(gateText) {
  let unproven;
  let total;
  try {
    unproven = unprovenInvocations(gateText, supportsSelftestInRepo);
    total = gateInvocations(gateText).invocations.length;
  } catch (error) {
    console.log(`FAIL: ${error.message}`);
    return 1;
  }
  for (const item of unproven) console.log(`gate [${item.gate}] ${item.script}${item.args.trimEnd()}`);
  const scripts = new Set(unproven.map((item) => item.script)).size;
  console.log(
    `INVENTORY: INV-VERIFY-001 — ${unproven.length} of ${total} checker invocations (${scripts} scripts) ` +
      'have no in-gate mutation proof (--selftest, --self-test or a sibling suite the gate runs)',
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
