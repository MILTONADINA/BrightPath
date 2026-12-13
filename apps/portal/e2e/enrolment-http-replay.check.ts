import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';

// Execute the actual transport functions without importing auth.fixture (which loads accounts).
const source = readFileSync(new URL('./list-p3-bff.ts', import.meta.url), 'utf8');
const ast = ts.createSourceFile('list-p3-bff.ts', source, ts.ScriptTarget.Latest, true);
const functions = ast.statements.filter((statement) =>
  ts.isFunctionDeclaration(statement) && ['bffCall', 'bffPostJson'].includes(statement.name?.text ?? '')
).map((statement) => statement.getText(ast)).join('\n');
const runtime = runInNewContext(
  ts.transpile(`${functions}\nexports.call = bffPostJson;`, { module: ts.ModuleKind.CommonJS }),
  { exports: {}, randomUUID, CSRF_HEADER: 'x-bp-csrf' }
);
// The VM evaluates the final assignment, returning the real exported function.
const page = { evaluate: async (_callback: unknown, input: unknown) => input };

test('BFF transport override preserves the domain intent and changes only the HTTP replay identity', async () => {
  const body = { intent_id: 'intent-1', learner_id: 'learner-1' };
  const first = await runtime(page, '/enrolment-prerequisites', 'test-csrf-1', body);
  const replay = await runtime(page, '/enrolment-prerequisites', 'test-csrf-1', body, 'idem-readback-1');
  assert.equal(first.headers['Idempotency-Key'], 'intent-1');
  assert.equal(replay.headers['Idempotency-Key'], 'idem-readback-1');
  assert.equal(replay.body, body);
  assert.equal(replay.body.intent_id, first.body.intent_id);
  assert.notEqual(replay.headers['X-Request-Id'], first.headers['X-Request-Id']);
});

test('both enrolment read-backs request a fresh HTTP identity rather than a cached transport replay', () => {
  const journey = readFileSync(new URL('./list-a-enrolment.ts', import.meta.url), 'utf8');
  const tree = ts.createSourceFile('list-a-enrolment.ts', journey, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  function visit(node: ts.Node): void {
    if (ts.isVariableDeclaration(node) && ['replay', 'consumed'].includes(node.name.getText(tree))) {
      const call = node.initializer;
      assert.ok(call && ts.isAwaitExpression(call) && ts.isCallExpression(call.expression));
      const args = call.expression.arguments;
      assert.equal(args.length, 5, `${node.name.getText(tree)} must bypass the HTTP response cache`);
      assert.equal(args[4].getText(tree), 'randomUUID()');
      assert.equal(args[3].getText(tree), node.name.getText(tree) === 'replay' ? 'membershipBody' : 'prerequisiteBody');
      found.push(node.name.getText(tree));
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  assert.deepEqual(found.sort(), ['consumed', 'replay']);
});
