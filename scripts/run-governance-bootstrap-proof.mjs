#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PROOFS = [
  ['scripts/check-governance-bootstrap-source.test.mjs', 6],
  ['scripts/check-pr-spec-contract.test.mjs', 30],
  ['scripts/branch-governance-maintenance.test.mjs', 10],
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
      console.log(`PASS: ${path} (${floor}+ tests, zero failures)`);
    }
  }
  return failed ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exitCode = runProofs();
}
