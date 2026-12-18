#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PROOFS = [
  ['scripts/check-governance-bootstrap-source.test.mjs', 34],
  ['scripts/check-pr-spec-contract.test.mjs', 105],
  ['scripts/branch-governance-maintenance.test.mjs', 25],
];
const GRAPH_PROOF = 'scripts/test-branch-graph-recurrence.py';
const GRAPH_CASES = [
  'two complete release/reconciliation cycles',
  'first main advance squashed',
  'first reconciliation squashed',
  'second main advance squashed',
  'second reconciliation squashed',
  'first reconciliation skipped',
  'current verifier accepts the same omitted GitHub field',
];

export function summaryProblems(output, status, floor) {
  const tests = [...output.matchAll(/^# tests (\d+)$/gm)].at(-1)?.[1];
  const pass = [...output.matchAll(/^# pass (\d+)$/gm)].at(-1)?.[1];
  const fail = [...output.matchAll(/^# fail (\d+)$/gm)].at(-1)?.[1];
  if (status !== 0 || tests === undefined || pass === undefined || fail === undefined ||
      Number(tests) < floor || Number(pass) !== Number(tests) || Number(fail) !== 0) {
    return `exit=${status} pass=${pass ?? 'missing'}/${tests ?? 'missing'} ` +
      `fail=${fail ?? 'missing'} floor=${floor}`;
  }
  return null;
}

export function graphSummaryProblems(output, status) {
  const lines = output.trim().split(/\r?\n/);
  if (status !== 0 || !GRAPH_CASES.every((name) => lines.includes(`PASS: ${name}`)) ||
      lines.length !== GRAPH_CASES.length) {
    return `exit=${status} passed=${lines.filter((line) => line.startsWith('PASS: ')).length}/${GRAPH_CASES.length}`;
  }
  return null;
}

export function runProofs() {
  let failed = false;
  for (const [path, floor] of PROOFS) {
    const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', path], {
      encoding: 'utf8', maxBuffer: 2 ** 24, timeout: 120000,
    });
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
    const problem = summaryProblems(output, result.status, floor);
    if (problem) {
      console.error(`FAIL: ${path}: ${problem}`);
      console.error(output);
      if (result.error) console.error(result.error.message);
      failed = true;
    } else {
      const count = [...output.matchAll(/^# tests (\d+)$/gm)].at(-1)?.[1];
      console.log(`PASS: ${path} (${count} tests, zero failures; floor ${floor})`);
    }
  }
  const graph = spawnSync('python3', [GRAPH_PROOF], {
    encoding: 'utf8', maxBuffer: 2 ** 22, timeout: 120000,
  });
  const graphOutput = `${graph.stdout ?? ''}${graph.stderr ?? ''}`;
  const graphProblem = graphSummaryProblems(graphOutput, graph.status);
  if (graphProblem) {
    console.error(`FAIL: ${GRAPH_PROOF}: ${graphProblem}`);
    console.error(graphOutput);
    if (graph.error) console.error(graph.error.message);
    failed = true;
  } else {
    console.log(`PASS: ${GRAPH_PROOF} (seven graph scenarios)`);
  }
  return failed ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exitCode = runProofs();
}
