// Five fixed-rule sample mutations for Gate [11]; disposable code, no live target.
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const repo = process.cwd();
const require = createRequire(resolve(repo, 'package.json'));
const ts = require('typescript');
// Never launch a package manager in the partial export: it can auto-install
// against the shared node_modules symlink instead of using the synced lockfile.
const backendRequire = createRequire(resolve(repo, 'backend/package.json'));
const jestBinary = backendRequire.resolve('jest/bin/jest');
function validateMutation(result) {
  assert.equal(result.exit, 1, result.output);
  assert.match(result.output, /Tests:\s+1 failed,/);
  assert.match(result.output, /Expected:|Expected\s+-\s+\d|Expected constructor:|Received promise resolved|Expected number of calls:/);
}
if (process.argv[2] === '--selftest') {
  for (const message of ['Expected: 0', '- Expected  - 11', 'Expected constructor: ForbiddenException', 'Received promise resolved']) {
    validateMutation({ exit: 1, output: `${message}\nTests:       1 failed, 3 skipped, 4 total` });
  }
  assert.throws(() => validateMutation({ exit: 1, output: 'Cannot find module\nTests:       0 total' }));
  assert.throws(() => validateMutation({ exit: 0, output: 'Expected: 0\nTests:       1 failed, 4 total' }));
  assert.ok(jestBinary.startsWith(repo + '/node_modules/'));
  console.log('GATE11 MUTATION_SELFTEST PASS: equality/diff/refusal formats admitted; module/exit errors refused; installed binary only');
  process.exit(0);
}
const data = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const scratchRoot = process.env.TMPDIR;
assert.ok(scratchRoot?.startsWith('/Users/milton/.hermes/cache/scratch'));
const scratch = mkdtempSync(join(scratchRoot, 'gate11-mutations-'));
const proofs = [
  { sample: 1, file: 'academic/report-cards/report-cards.controller.ts', method: 'generateReportCard', replacement: 'return { wrong: true };' },
  { sample: 2, file: 'activities/activities-session-actions.controller.ts', method: 'recordSessionAttendance', replacement: 'return { wrong: true };' },
  { sample: 16, file: 'institution/institution-pre-primary.controller.ts', method: 'createPrePrimaryAssessment', replacement: 'this.prePrimaryService.create(req.user.sub, data); return { wrong: true };' },
  { sample: 17, file: 'institution/institution-secondary-prefect.controller.ts', method: 'appointPrefect', replacement: 'this.secondaryService.appointPrefect(req.user.sub, data); return { wrong: true };' },
  { sample: 22, file: 'notifications/notification.service.ts', method: 'getUnreadCount', replacement: 'return this.records.getUnreadCount(userId, tenantId).then(() => 999);' },
];
const results = [];
function jest(spec, pattern) {
  const args = [jestBinary, '--runTestsByPath', spec, '--maxWorkers=2', '--colors=false'];
  if (pattern) args.push('--testNamePattern', pattern);
  const command = `nice -n 10 ${process.execPath} ${args.map((arg) => JSON.stringify(arg)).join(' ')}`;
  const result = spawnSync('nice', ['-n', '10', process.execPath, ...args], {
    cwd: join(scratch, 'backend'), encoding: 'utf8', maxBuffer: 10 * 1024 * 1024,
  });
  return { command, exit: result.status, output: result.stdout + result.stderr };
}
try {
  const archive = execFileSync('git', ['archive', 'HEAD', 'backend/src', 'backend/test/support',
    'backend/package.json', 'backend/tsconfig.json'], { maxBuffer: 256 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-', '-C', scratch], { input: archive });
  symlinkSync(join(repo, 'backend/node_modules'), join(scratch, 'backend/node_modules'), 'dir');
  for (const proof of proofs) {
    const sample = data.sample.find((row) => row.sample === proof.sample);
    assert.ok(sample);
    const file = join(scratch, 'backend/src', proof.file);
    const original = readFileSync(file, 'utf8');
    const source = ts.createSourceFile(file, original, ts.ScriptTarget.Latest, true);
    const methods = [];
    function visit(node) {
      if (ts.isMethodDeclaration(node) && node.name.getText(source) === proof.method) methods.push(node);
      ts.forEachChild(node, visit);
    }
    visit(source);
    assert.equal(methods.length, 1, `${proof.file}: method must resolve uniquely`);
    const body = methods[0].body;
    assert.ok(body);
    const pattern = sample.newTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const spec = sample.file.replace('backend/', '');
    const baseline = jest(spec, pattern);
    assert.equal(baseline.exit, 0, baseline.output);
    writeFileSync(file, original.slice(0, body.getStart(source)) + `{ ${proof.replacement} }` + original.slice(body.end));
    let mutation;
    try {
      mutation = jest(spec, pattern);
      validateMutation(mutation);
    } finally {
      writeFileSync(file, original);
    }
    const restored = jest(spec, pattern);
    assert.equal(restored.exit, 0, restored.output);
    const line = mutation.output.split('\n').find((text) => /^Tests:/.test(text));
    const passLine = restored.output.split('\n').find((text) => /^Tests:/.test(text));
    console.log(`GATE11 MUTATION sample=${proof.sample} method=${proof.method} exit=${mutation.exit} ${line}`);
    console.log(`GATE11 RESTORED sample=${proof.sample} method=${proof.method} exit=${restored.exit} ${passLine}`);
    results.push({ ...proof, title: sample.newTitle, spec, baseline, mutation, restored });
  }
  writeFileSync(process.argv[3], JSON.stringify(results, null, 2) + '\n');
} finally {
  rmSync(scratch, { recursive: true, force: true });
  console.log(`GATE11 SCRATCH_REMOVED ${scratch}`);
}
