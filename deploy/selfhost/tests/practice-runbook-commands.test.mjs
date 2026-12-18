// Hosted-runbook practice commands (rehearsal dry run c3de3d9e88): Appendix A, the practice README
// and the runbook steps must agree with the code they drive. Appendix A is never executed here: it
// only runs against the pinned live practice folder. Its source is checked statically, and its pure
// teardown helper is evaluated from the extracted text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const runbook = readFileSync('docs/deployment/HOSTED_RUNBOOK.md', 'utf8');
const readme = readFileSync('deploy/selfhost/practice/README.md', 'utf8');

function appendixSource(text = runbook) {
  const appendix = text.slice(text.indexOf('## Appendix A.'));
  const m = /```js\n([\s\S]*?)\n```/.exec(appendix);
  assert.ok(m, 'Appendix A carries one js block');
  return m[1];
}

/** Every `cmd(label, 'docker', [ 'run', ... ])` array in the appendix, as its string elements. */
function appendixDockerRuns(source) {
  const runs = [];
  for (const m of source.matchAll(/cmd\(\s*([^,]+),\s*'docker',\s*\[([\s\S]*?)\]\)/g)) {
    const items = [...m[2].matchAll(/'([^'\\]*)'|`([^`]*)`/g)].map((x) => x[1] ?? x[2]);
    if (items[0] === 'run') runs.push({ label: m[1].trim(), items });
  }
  return runs;
}

/** Shell commands in ```sh fences and in four-space indented README blocks. */
function shellLines(text) {
  const lines = [];
  for (const m of text.matchAll(/```(?:sh|bash)\n([\s\S]*?)```/g)) lines.push(...m[1].split('\n'));
  for (const m of text.matchAll(/(?:^|\n)\n((?: {4,}\S.*\n?)+)/g))
    lines.push(...m[1].split('\n').map((l) => l.trim()));
  return lines.map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
}

test('D9: every docker run of the candidate image in Appendix A disables the backend HTTP healthcheck', () => {
  const runs = appendixDockerRuns(appendixSource()).filter((r) => r.items.includes('${project}:candidate'));
  assert.deepEqual(runs.map((r) => r.label).sort(), ["'build-allowlist'", "'mount-prime'", 'action'].sort());
  for (const r of runs) assert.ok(r.items.includes('--no-healthcheck'), `${r.label} keeps the image HEALTHCHECK`);
  // The Dockerfile really carries an HTTP HEALTHCHECK, so the flag matters.
  assert.match(readFileSync('backend/Dockerfile.selfhost', 'utf8'), /^HEALTHCHECK [\s\S]*?\/api\/v1\/health/m);
});

test('D9: documented docker run commands of the candidate image disable the healthcheck', () => {
  const lines = [...shellLines(readme), ...shellLines(runbook)].filter((l) => /\bdocker run\b/.test(l) && /:candidate"?\s/.test(l));
  assert.ok(lines.length >= 1, 'the README signer command is found');
  for (const line of lines) assert.match(line, /docker run (?:\S+ )*--no-healthcheck\b/, line);
});

test('D12: core primes the bind mounts read-only, network-less, before starting the provider core', () => {
  const source = appendixSource();
  const core = source.slice(source.indexOf("} else if (action === 'core') {"), source.indexOf("} else if (action === 'db') {"));
  const prime = appendixDockerRuns(core).find((r) => r.label === "'mount-prime'");
  assert.ok(prime, 'core runs mount-prime');
  for (const item of ['--rm', '--no-healthcheck', '--network', 'none', '${run}:/prime/run:ro', '${repo}:/prime/repo:ro'])
    assert.ok(prime.items.includes(item), item);
  assert.ok(prime.items.some((i) => i.includes('bp-selfhost-init.sql')), 'it proves the failing file bind is visible');
  assert.ok(core.indexOf("cmd('mount-prime'") < core.indexOf("dc('core'"), 'prime precedes up');
  assert.match(core, /if \(prime\.code\) process\.exit\(prime\.code\);\s*process\.exitCode = dc\('core'/);
});

function teardownComparison() {
  const source = appendixSource();
  const start = source.indexOf('function teardownComparison(');
  const end = source.indexOf('} // end teardownComparison');
  assert.ok(start >= 0 && end > start, 'Appendix A defines teardownComparison');
  return new Function(`${source.slice(start, end + 1)}; return teardownComparison;`)();
}

test('teardown: only the named protected projects decide unchanged; other projects are listed, not judged', () => {
  const compare = teardownComparison();
  const prefixes = ['bp-v1-20261120-', 'bp-v1b-20261127-'];
  const protectedBefore = ['bp-v1b-20261127-db-1'];
  const before = ['bp-v1b-20261127-db-1', 'bp-job-p-92b7-db-1', 'bp-job-p-c4f1-db-1'];
  // Another job's project changed and this project's own containers are gone: still unchanged.
  const other = compare(before, ['bp-v1b-20261127-db-1', 'bp-job-x-1'], protectedBefore, 'bp-job-p-c4f1', prefixes);
  assert.equal(other.unchanged, true);
  assert.deepEqual(other.otherAdded, ['bp-job-x-1']);
  assert.deepEqual(other.otherRemoved, ['bp-job-p-92b7-db-1']);
  assert.deepEqual([other.protectedAdded, other.protectedRemoved], [[], []]);
  // A protected project changed: unchanged=false with its exact names.
  const started = compare(before, ['bp-v1b-20261127-db-1', 'bp-v1b-20261127-rest-1'], protectedBefore, 'bp-job-p-c4f1', prefixes);
  assert.equal(started.unchanged, false);
  assert.deepEqual(started.protectedAdded, ['bp-v1b-20261127-rest-1']);
  const stopped = compare(before, [], protectedBefore, 'bp-job-p-c4f1', prefixes);
  assert.equal(stopped.unchanged, false);
  assert.deepEqual(stopped.protectedRemoved, ['bp-v1b-20261127-db-1']);
  // A run initialized before the full snapshot existed reports absence instead of guessing.
  const old = compare(null, ['bp-v1b-20261127-db-1'], protectedBefore, 'bp-job-p-c4f1', prefixes);
  assert.equal(old.unchanged, true);
  assert.equal(old.otherAdded, null);
  const source = appendixSource();
  const down = source.slice(source.indexOf("} else if (action === 'down') {"));
  for (const line of ['REHEARSAL_PROTECTED_CHANGE added=', 'REHEARSAL_OTHER_PROJECTS_CHANGE added=', 'REHEARSAL_PROTECTED_PROJECTS unchanged='])
    assert.ok(down.includes(line), line);
  assert.match(source, /put\('containers-before\.json', containerNames\(before\.output\)\);/);
});
