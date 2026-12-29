// INV-CONTRACT-002: naming collisions must fail before the Dart analyzer runs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { dartMemberName, findDartNameCollisions } from './check-openapi-dart-name-collisions.mjs';

const script = fileURLToPath(new URL('./check-openapi-dart-name-collisions.mjs', import.meta.url));
const object = (...names) => ({ type: 'object', properties: Object.fromEntries(names.map((name) => [name, { type: 'string' }])) });
const contract = (schemas) => ({ openapi: '3.0.0', components: { schemas } });
const duplicates = () => object('has_more', 'hasMore', 'next_cursor', 'nextCursor');

function runFixture(t, contents, args = []) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-dart-name-check-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const input = join(dir, 'openapi.json');
  const source = typeof contents === 'string' ? contents : JSON.stringify(contents);
  writeFileSync(input, source);
  const result = spawnSync(process.execPath, [script, input, ...args], { encoding: 'utf8' });
  assert.equal(readFileSync(input, 'utf8'), source);
  return result;
}

test('snake, camel and hyphen spellings share their generated member name', () => {
  for (const name of ['has_more', 'hasMore', 'has-more', '_has_more', 'has__more']) {
    assert.equal(dartMemberName(name), 'hasMore');
  }
  assert.equal(dartMemberName('next_cursor'), 'nextCursor');
});

test('preserves all-uppercase names and acronym case like the pinned Dart generator', () => {
  assert.equal(dartMemberName('URL'), 'URL');
  assert.equal(dartMemberName('URL_value'), 'uRLValue');
  assert.equal(dartMemberName('urlValue'), 'urlValue');
  assert.equal(dartMemberName('HTTP_CODE'), 'HTTP_CODE');
});

test('handles reserved words, leading digits, underscores and special characters', () => {
  assert.equal(dartMemberName('class'), 'class_');
  assert.equal(dartMemberName('Class_'), 'class_');
  assert.equal(dartMemberName('42_value'), 'n42value');
  assert.equal(dartMemberName('_'), 'underscore');
  assert.equal(dartMemberName('price$'), 'priceDollar');
  assert.equal(dartMemberName('price.due'), 'pricePeriodDue');
  assert.equal(dartMemberName('has more'), 'hasMore');
});

test('reports both invoice collisions with exact schema and original wire names', () => {
  assert.deepEqual(findDartNameCollisions(contract({ InvoiceMeta: duplicates() })), {
    checked: 1,
    collisions: [
      { schema: '#/components/schemas/InvoiceMeta', member: 'hasMore', properties: ['hasMore', 'has_more'] },
      { schema: '#/components/schemas/InvoiceMeta', member: 'nextCursor', properties: ['nextCursor', 'next_cursor'] },
    ],
  });
});

test('sweeps every schema, not just invoice metadata', () => {
  const result = findDartNameCollisions(contract({ First: duplicates(), Second: object('student_id', 'studentId'), Clean: object('id') }));
  assert.equal(result.checked, 3);
  assert.equal(result.collisions.length, 3);
  assert.equal(result.collisions[2].schema, '#/components/schemas/Second');
});

test('separate objects may reuse the same Dart name', () => {
  assert.deepEqual(findDartNameCollisions(contract({ First: object('next_cursor'), Second: object('nextCursor') })).collisions, []);
});

test('finds nested object, array item and additionalProperties collisions', () => {
  const doc = contract({ Parent: { type: 'object', properties: {
    child: duplicates(), rows: { type: 'array', items: duplicates() },
    bag: { type: 'object', additionalProperties: duplicates() },
  } } });
  const result = findDartNameCollisions(doc);
  assert.equal(result.collisions.length, 6);
  assert.ok(result.collisions.some((row) => row.schema.endsWith('/rows/items')));
  assert.ok(result.collisions.some((row) => row.schema.endsWith('/bag/additionalProperties')));
});

test('finds inline response schemas outside components.schemas', () => {
  const doc = contract({ Clean: object('id') });
  doc.paths = { '/invoices': { get: { responses: { 200: { content: { 'application/json': { schema: duplicates() } } } } } } };
  const result = findDartNameCollisions(doc);
  assert.equal(result.collisions.length, 2);
  assert.ok(result.collisions[0].schema.startsWith('#/paths/~1invoices/'));
});

test('checks allOf inheritance, resolves local references and terminates cycles', () => {
  const doc = contract({
    Base: object('has_more'),
    Derived: { allOf: [{ $ref: '#/components/schemas/Base' }, object('hasMore')] },
    Cycle: { allOf: [{ $ref: '#/components/schemas/Cycle' }, object('id')] },
  });
  const result = findDartNameCollisions(doc);
  assert.equal(result.collisions.length, 1);
  assert.equal(result.collisions[0].schema, '#/components/schemas/Derived');
});

test('does not merge alternative models or report repeated identical wire names', () => {
  const result = findDartNameCollisions(contract({
    Alternative: { oneOf: [object('has_more'), object('hasMore')] },
    Repeated: { allOf: [object('id'), object('id')] },
  }));
  assert.deepEqual(result.collisions, []);
});

test('ignores payload examples but visits schemas of properties called default', () => {
  const doc = contract({ Clean: { ...object('id'), example: duplicates(), default: duplicates() },
    Nested: { type: 'object', properties: { default: duplicates() } } });
  assert.equal(findDartNameCollisions(doc).collisions.length, 2);
});

test('fails closed on absent or vacuous schema catalogues and broken references', () => {
  for (const doc of [{}, contract({}), contract({ Scalar: { type: 'string' } })]) {
    assert.throws(() => findDartNameCollisions(doc), /schemas|object schemas/);
  }
  assert.throws(() => findDartNameCollisions(contract({ Broken: { allOf: [{ $ref: '#/components/schemas/Missing' }] } })), /Unresolved schema reference/);
  assert.throws(() => findDartNameCollisions(contract({ Broken: { allOf: [{ $ref: 'remote.json#/Meta' }] } })), /Unsupported external schema reference/);
});

test('CLI refuses the original duplicate contract and names both errors', (t) => {
  const result = runFixture(t, contract({ InvoiceMeta: duplicates() }));
  assert.equal(result.status, 1);
  assert.match(result.stderr, /InvoiceMeta: hasMore, has_more collapse to Dart member hasMore/);
  assert.match(result.stderr, /InvoiceMeta: nextCursor, next_cursor collapse to Dart member nextCursor/);
  assert.equal(result.stdout, '');
});

test('CLI accepts the corrected contract without changing the input', (t) => {
  const result = runFixture(t, contract({ InvoiceMeta: object('hasMore', 'nextCursor') }));
  assert.equal(result.status, 0);
  assert.match(result.stdout, /PASS: OpenAPI Dart member names are collision-free \(1 object schemas checked\)/);
  assert.equal(result.stderr, '');
});

test('CLI rejects invalid JSON and invalid arguments', (t) => {
  assert.equal(runFixture(t, '{').status, 1);
  const result = runFixture(t, contract({ Meta: object('id') }), ['extra']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /usage:/);
});
