#!/usr/bin/env node
/**
 * Gate [62] — the BPA-LIBRARY mutation catalogue is current and lists at least
 * the pinned number of mutants (INV-VERIFY-001/002/013). The verdict is a pure
 * function so `check-library-mutation-gate.test.mjs` can prove it fails on a
 * stale catalogue, a short catalogue, a count that disagrees with the listing
 * and an unreadable listing.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** The catalogue lists 61 mutants; shrinking it must be a reviewed change here. */
export const LIBRARY_MUTANT_FLOOR = 61;

/** Returns every reason the gate fails; an empty list is a pass. */
export function libraryMutationGateFailures({
  catalogueStatus,
  listOutput,
  floor = LIBRARY_MUTANT_FLOOR,
}) {
  const failures = [];
  if (catalogueStatus !== 0) {
    failures.push(
      `the mutation catalogue is stale (catalogue check exit ${catalogueStatus})`,
    );
  }
  const lines = String(listOutput).split('\n').filter(Boolean);
  const summary = lines.filter((line) => /^\d+ mutants$/.test(line)).at(-1);
  if (summary === undefined) {
    failures.push('the mutation proof listing printed no "<n> mutants" line');
    return failures;
  }
  const stated = Number.parseInt(summary, 10);
  const listed = lines.filter((line) => line.split('\t').length >= 3).length;
  if (listed !== stated) {
    failures.push(`the listing states ${stated} mutants but prints ${listed}`);
  }
  if (stated < floor) {
    failures.push(`library mutation proof lists ${stated} mutants; floor is ${floor}`);
  }
  return failures;
}

function main() {
  const run = (command, args) =>
    spawnSync(command, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  const catalogue = spawnSync('python3', ['scripts/library-mutation-catalogue.py', '--check'], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  process.stdout.write(String(catalogue.stdout ?? ''));
  process.stderr.write(String(catalogue.stderr ?? ''));
  const list = run(process.execPath, ['scripts/library-mutation-proof.mjs', '--list']);
  const floorArg = process.argv.indexOf('--floor');
  const floor =
    floorArg >= 0 ? Number.parseInt(process.argv[floorArg + 1], 10) : LIBRARY_MUTANT_FLOOR;
  const failures = libraryMutationGateFailures({
    catalogueStatus: catalogue.status ?? 1,
    listOutput: list.status === 0 ? list.stdout : '',
    floor,
  });
  if (failures.length > 0) {
    for (const failure of failures) console.error(`FAIL: ${failure}`);
    process.exit(1);
  }
  const count = String(list.stdout).split('\n').filter((l) => /^\d+ mutants$/.test(l)).at(-1);
  console.log(`PASS: library mutation proof lists ${count} (floor ${floor})`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
