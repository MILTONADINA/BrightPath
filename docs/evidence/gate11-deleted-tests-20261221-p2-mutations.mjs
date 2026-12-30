// Gate [11], partition 2: wrong-return mutations in an isolated, environment-file-free export.
// Run from the repository root after the frozen install. Input is the companion ledger JSON.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const repo = process.cwd();
const require = createRequire(resolve(repo, 'package.json'));
const ts = require('typescript');
const backendRequire = createRequire(resolve(repo, 'backend/package.json'));
const jestBinary = backendRequire.resolve('jest/bin/jest');
const ledger = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const output = resolve(process.argv[3]);
const scratchRoot = '/Users/milton/.hermes/cache/scratch';
assert.ok(output.startsWith(`${scratchRoot}/`), 'proof output must be scratch-local');
assert.equal(ledger.folded_sample.rows.length, 20);
const scratch = mkdtempSync(join(scratchRoot, 'g11-p2-mutations-'));
const groups = new Map();
for (const row of ledger.folded_sample.rows) {
  const id = `${row.productionFile}:${row.method}:${row.runtimeTitle}`;
  if (!groups.has(id)) groups.set(id, []);
  groups.get(id).push(row);
}

function run(spec, title, label) {
  const memoryCommand = ['python3', join(process.env.HOME,
    'Library/Application Support/BrightPath/tools/workers/mem-guard.py'), '--wait', '600'];
  const memory = spawnSync(memoryCommand[0], memoryCommand.slice(1), { encoding: 'utf8' });
  process.stdout.write(memory.stdout);
  assert.equal(memory.status, 0, memory.stderr + memory.stdout);
  const pattern = `^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`;
  const report = join(scratch, `${label}.json`);
  const args = [jestBinary, '--runTestsByPath', spec.replace('backend/', ''), '--maxWorkers=2',
    '--colors=false', '--testNamePattern', pattern, '--json', '--outputFile', report];
  const command = `nice -n 10 ${process.execPath} ${args.map((arg) => JSON.stringify(arg)).join(' ')}`;
  const result = spawnSync('nice', ['-n', '10', process.execPath, ...args], {
    cwd: join(scratch, 'backend'), encoding: 'utf8', maxBuffer: 20 * 1024 * 1024,
  });
  const log = result.stdout + result.stderr;
  writeFileSync(join(scratch, `${label}.log`), log);
  assert.equal(result.signal, null, log);
  const data = JSON.parse(readFileSync(report, 'utf8'));
  assert.equal(data.numTotalTestSuites, 1, log);
  const selected = data.testResults.flatMap((suite) => suite.assertionResults)
    .filter((test) => test.status !== 'pending');
  assert.equal(selected.length, 1, log);
  assert.equal(selected[0].fullName, title, log);
  return { command, cwd: join(scratch, 'backend'), exit: result.status,
    summary: log.split('\n').find((line) => /^Tests:/.test(line)),
    selected: selected[0], output: log };
}

const archive = execFileSync('git', ['archive', 'HEAD', 'backend/src', 'backend/test/support',
  'backend/package.json', 'backend/tsconfig.json'], { maxBuffer: 256 * 1024 * 1024 });
execFileSync('tar', ['-xf', '-', '-C', scratch], { input: archive });
symlinkSync(join(repo, 'backend/node_modules'), join(scratch, 'backend/node_modules'), 'dir');
for (const spec of ledger.files_done) writeFileSync(join(scratch, spec), readFileSync(join(repo, spec)));
const results = [];
let index = 0;
for (const rows of groups.values()) {
  index += 1;
  const row = rows[0];
  const file = join(scratch, row.productionFile);
  const original = readFileSync(file, 'utf8');
  const source = ts.createSourceFile(file, original, ts.ScriptTarget.Latest, true);
  const methods = [];
  function visit(node) {
    if (ts.isMethodDeclaration(node) && node.name.getText(source) === row.method) methods.push(node);
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.equal(methods.length, 1, `${row.productionFile}:${row.method}: must resolve uniquely`);
  const body = methods[0].body;
  assert.ok(body);
  // Execute the original body unchanged, including its delegates and effects, then replace
  // either fulfillment or rejection with a wrong resolved object. No crypto is altered.
  const replacement = `{ return Promise.resolve((async () => ${body.getText(source)})())` +
    '.then(() => ({ wrong: true }), () => ({ wrong: true })); }';
  writeFileSync(file, original.slice(0, body.getStart(source)) + replacement + original.slice(body.end));
  let mutation;
  try {
    mutation = run(row.file, row.runtimeTitle, `mutation-${index}`);
    assert.equal(mutation.exit, 1, mutation.output);
    assert.equal(mutation.selected.status, 'failed', mutation.output);
    assert.match(mutation.selected.failureMessages.join('\n'),
      /Expected|Received|expect\(received\)|\.rejects/);
    assert.doesNotMatch(mutation.output, /Cannot find module|Test suite failed to run/);
  } finally {
    writeFileSync(file, original);
  }
  assert.equal(readFileSync(file, 'utf8'), original);
  const restored = run(row.file, row.runtimeTitle, `restored-${index}`);
  assert.equal(restored.exit, 0, restored.output);
  assert.equal(restored.selected.status, 'passed', restored.output);
  const failingLine = mutation.selected.failureMessages.join('\n').split('\n')
    .find((line) => /at .*\.spec(?:-helper)?\.ts:\d+:\d+/.test(line));
  assert.ok(failingLine, mutation.output);
  const samples = rows.map((r) => r.sample);
  console.log(`P2_MUTATION samples=${samples.join(',')} ${mutation.summary} ${failingLine.trim()}`);
  console.log(`P2_RESTORED samples=${samples.join(',')} ${restored.summary}`);
  results.push({ samples, productionFile: row.productionFile, method: row.method,
    replacement, runtimeTitle: row.runtimeTitle, spec: row.file, failing_line: failingLine.trim(),
    mutation, restored });
  writeFileSync(output, JSON.stringify({ scratch, results }, null, 2) + '\n');
}
assert.equal(results.reduce((sum, group) => sum + group.samples.length, 0), 20);
console.log(`P2_MUTATIONS PASS rows=20 unique_runs=${results.length} wrong_returns_failed=${results.length} restored_passed=${results.length}`);
// Retain only this owned scratch export and its logs for the independent verifier;
// no working-tree source, assertion or provider endpoint was changed.
console.log(`P2_MUTATION_SCRATCH ${scratch}`);
