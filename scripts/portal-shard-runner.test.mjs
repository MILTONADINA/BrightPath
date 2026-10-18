import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const source = readFileSync(
  new URL("./ci-local-gates.sh", import.meta.url),
  "utf8",
);
const start = source.indexOf("\nPORTAL_MIN_TESTS=");
const end = source.indexOf("\n# The production PWA check", start);
assert.ok(
  start >= 0 && end > start,
  "the complete production shard block must exist",
);
const block = source.slice(start, end);

function run(scenario) {
  const directory = mkdtempSync(join(tmpdir(), "brightpath-shard-proof-"));
  try {
    writeFileSync(
      join(directory, "pnpm"),
      `#!/usr/bin/env node
const shard = process.argv.find(arg => arg.startsWith('--shard=')).slice(8, 9);
if (process.env.PROOF_SCENARIO === 'failure' && shard === '1') {
  console.log('EARLY_SHARD_FAILURE_EVIDENCE');
  for (let i = 0; i < 180; i++) console.log('later diagnostic ' + i);
  console.log('Tests 7999 passed (8000)');
  process.exit(1);
}
if (process.env.PROOF_SCENARIO === 'killed' && shard === '2') {
  console.log('INTERRUPTED_SHARD_EVIDENCE');
  process.exit(137);
}
console.log('RAW_SHARD_' + shard);
if (process.env.PROOF_SCENARIO !== 'empty') console.log('Tests 8000 passed (8000)');
`,
      { mode: 0o755 },
    );
    const result = spawnSync(
      "bash",
      ["-c", "set -uo pipefail\nfail=0\n" + block + '\nexit "$fail"'],
      {
        encoding: "utf8",
        timeout: 10000,
        env: {
          ...process.env,
          PATH: directory + ":" + process.env.PATH,
          TMPDIR: directory,
          PROOF_SCENARIO: scenario,
        },
      },
    );
    assert.ifError(result.error);
    const logDirectory = readdirSync(directory).find((name) =>
      name.startsWith("brightpath-portal-vitest."),
    );
    assert.ok(logDirectory, "raw shard log directory is retained");
    const logs = [1, 2, 3].map((i) =>
      readFileSync(join(directory, logDirectory, `shard-${i}.log`), "utf8"),
    );
    return { ...result, logs };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("the actual shard block retains all successful raw logs and aggregates every count", () => {
  const result = run("success");
  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stdout,
    /PASS: portal Vitest — 24000 tests across 3 isolated shards/,
  );
  result.logs.forEach((log, i) =>
    assert.match(log, new RegExp(`RAW_SHARD_${i + 1}`)),
  );
});

test("an early failed shard retains complete evidence even after later shards succeed", () => {
  const result = run("failure");
  assert.equal(result.status, 1);
  assert.match(result.stdout, /EARLY_SHARD_FAILURE_EVIDENCE/);
  assert.match(result.logs[0], /EARLY_SHARD_FAILURE_EVIDENCE/);
  assert.match(result.logs[2], /RAW_SHARD_3/);
  assert.match(result.stdout, /FAIL: portal Vitest \(exit 1, 23999 passed/);
});

test("a terminated shard cannot be hidden by a later successful shard", () => {
  const result = run("killed");
  assert.equal(result.status, 1);
  assert.match(result.stdout, /FAIL: portal Vitest \(exit 137, 16000 passed/);
  assert.match(result.logs[1], /INTERRUPTED_SHARD_EVIDENCE/);
  assert.match(result.logs[2], /RAW_SHARD_3/);
});

test("successful process exits without test totals still fail the corpus floor", () => {
  const result = run("empty");
  assert.equal(result.status, 1);
  assert.match(result.stdout, /FAIL: portal Vitest \(exit 0, 0 passed/);
  assert.ok(result.logs.every((log) => log.includes("RAW_SHARD_")));
});
