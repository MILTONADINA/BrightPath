// Read-only continuation audit; run from the checkout root. No database access.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const root = process.cwd();
const require = createRequire(join(root, 'backend/package.json'));
const ts = require('typescript');
const base = '2c83e869bb';
const path = 'backend/src/disciplinary/conduct/conduct-authority-race.postgres.integration.spec.ts';
const before = execFileSync('git', ['show', `${base}:${path}`], { encoding: 'utf8' });
const after = readFileSync(path, 'utf8');
const parse = (text) => ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
function raceCallback(source) {
  let callback;
  const walk = (node) => {
    if (ts.isCallExpression(node) && ts.isCallExpression(node.expression)
      && ts.isPropertyAccessExpression(node.expression.expression)
      && node.expression.expression.expression.getText(source) === 'it'
      && node.expression.expression.name.text === 'each') {
      assert.equal(callback, undefined, 'ambiguous race callback');
      callback = node.arguments[1];
    }
    ts.forEachChild(node, walk);
  };
  walk(source);
  assert.ok(callback && ts.isArrowFunction(callback) && ts.isBlock(callback.body));
  return callback;
}
function shape(node) {
  const children = [];
  ts.forEachChild(node, (child) => { children.push(shape(child)); });
  return { kind: node.kind, text: node.text, children };
}
function databaseStatements(callback) {
  const statements = callback.body.statements;
  const start = statements.findIndex((node) => ts.isVariableStatement(node)
    && node.declarationList.declarations.some((decl) => decl.name.getText() === 'sql'));
  assert.ok(start >= 0);
  return statements.slice(start).map(shape);
}
function assertionCount(callback) {
  let count = 0;
  const walk = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'expect') count += 1;
    ts.forEachChild(node, walk);
  };
  walk(callback);
  return count;
}
const oldCallback = raceCallback(parse(before));
const newCallback = raceCallback(parse(after));
assert.deepEqual(databaseStatements(newCallback), databaseStatements(oldCallback));
const oldAssertions = assertionCount(oldCallback);
assert.equal(assertionCount(newCallback), oldAssertions);
console.log(`CONDUCT R3 PRESERVATION: ${oldAssertions} original race assertions retained; database statements structurally identical`);
const changes = execFileSync('git', ['diff', '--name-only', base, '--', 'backend/src/disciplinary', 'backend/prisma/schema.prisma', 'supabase/migrations'], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
assert.deepEqual(changes.filter((file) => !file.endsWith('.spec.ts')), []);
console.log('CONDUCT R3 SCOPE: no production source, schema, migration, controller or DTO changes from 2c83e869bb');
for (const pattern of [
  'backend/src/onboarding/onboarding-invitation-reissue.postgres.integration.spec.ts',
  'backend/src/common/natural-key-lock.postgres.integration.spec.ts',
]) {
  const source = readFileSync(pattern, 'utf8');
  assert.match(source, /expect\(ownedDatabaseUrl\)\.toThrow/);
  assert.match(source, /const describePg = process\.env\./);
  assert.match(source, /: \(_name: string, _suite: \(\) => void\): void => undefined/);
  const line = source.split('\n').findIndex((text) => text.includes('const describePg =')) + 1;
  console.log(`CONDUCT R3 PATTERN: ${pattern}:${line}; absent URL runs admission; database cases are not registered`);
}
const runner = 'scripts/run-r124-finance-postgres-regression.sh';
assert.ok(!readFileSync(runner, 'utf8').includes(path.replace('backend/', '')));
console.log(`CONDUCT R3 FOLLOW_UP: ${runner}; register ${path.replace('backend/', '')}; CONDUCT_TEST_DATABASE_URL; owned local bp_job_conduct_* whole-chain database; floor=2; zero skips; shared-owner edit pending`);
for (const controller of ['conduct-authority.controller.ts', 'conduct-safety-assignment.controller.ts']) {
  assert.ok(readFileSync(join('backend/src/disciplinary/conduct', controller), 'utf8').includes("@ReleaseOperationDisabled('conduct.authority.catalogue_pending')"));
}
console.log('CONDUCT R3 RELEASE: both authority controllers retain conduct.authority.catalogue_pending; no release admission changed');
console.log('CONDUCT R3 AUDIT: PASS');
