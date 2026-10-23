import assert from 'node:assert/strict';
import test from 'node:test';

import { readFileSync } from 'node:fs';

import { RELEASED_SHA256, compareSpecs, evaluate, overriddenInputs, releasedPinProblems, selftest, validateExceptions } from './check-openapi-breaking.mjs';

const schema = (body) => ({
  openapi: '3.0.0',
  paths: {
    '/x': {
      post: {
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/In' } } },
        },
        responses: {
          200: {
            description: 'ok',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Out' } } },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      In: { type: 'object', properties: { a: { type: 'string' }, b: { type: 'string' } }, ...body },
      Out: { type: 'object', properties: { id: { type: 'string' } } },
    },
  },
});

const kinds = (released, current) => compareSpecs(released, current).map((f) => f.kind);

test('inline selftest passes', () => {
  assert.equal(selftest(), 0);
});

test('a request enum added to an open schema is refused', () => {
  const next = schema({});
  next.components.schemas.In.properties.a.enum = ['only'];
  assert.deepEqual(kinds(schema({}), next), ['narrowed-enum']);
});

test('a removed request property is refused', () => {
  const next = schema({});
  delete next.components.schemas.In.properties.b;
  assert.deepEqual(kinds(schema({}), next), ['removed-request-field']);
});

test('request additionalProperties:false, const, uniqueItems and multipleOf are refused', () => {
  const closed = schema({ additionalProperties: false });
  assert.deepEqual(kinds(schema({}), closed), ['changed-constraint']);
  for (const [key, value] of [['const', 'x'], ['multipleOf', 5]]) {
    const next = schema({});
    next.components.schemas.In.properties.a[key] = value;
    assert.deepEqual(kinds(schema({}), next), ['changed-constraint'], key);
  }
  const released = schema({});
  released.components.schemas.In.properties.a = { type: 'array', items: { type: 'string' } };
  const next = structuredClone(released);
  next.components.schemas.In.properties.a.uniqueItems = true;
  assert.deepEqual(kinds(released, next), ['changed-constraint']);
});

test('oneOf, anyOf and allOf added to an open request schema are refused', () => {
  for (const key of ['oneOf', 'anyOf', 'allOf']) {
    const next = schema({});
    next.components.schemas.In.properties.a[key] = [{ type: 'string' }];
    assert.deepEqual(kinds(schema({}), next), ['changed-constraint'], key);
  }
});

test('the same additions on a response schema are not request breaks', () => {
  const next = schema({});
  next.components.schemas.Out.properties.id.enum = ['a'];
  assert.deepEqual(kinds(schema({}), next), []);
});

test('an exception covers only the exact break it was reviewed for', () => {
  const released = schema({});
  released.components.schemas.In.properties.a.maxLength = 100;
  const first = structuredClone(released);
  first.components.schemas.In.properties.a.maxLength = 50;
  const second = structuredClone(released);
  second.components.schemas.In.properties.a.maxLength = 10;
  const [reviewed] = compareSpecs(released, first);
  const doc = {
    exceptions: [{ key: reviewed.key, reason: 'reviewed intentional tightening', clause: 'INV-CONTRACT-032', approver: 'api-owner', expires: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10) }],
  };
  assert.equal(evaluate(released, first, doc).blocked.length, 0);
  assert.equal(evaluate(released, second, doc).blocked.length, 1);
});

test('the committed released snapshot matches its pinned hash', () => {
  const bytes = readFileSync(new URL('../backend/openapi.released.json', import.meta.url));
  assert.deepEqual(releasedPinProblems(bytes), []);
  assert.equal(RELEASED_SHA256.length, 64);
});

test('a shrunken snapshot is refused by the pin even above the count floors', () => {
  const doc = JSON.parse(readFileSync(new URL('../backend/openapi.released.json', import.meta.url), 'utf8'));
  delete doc.paths[Object.keys(doc.paths)[0]];
  assert.equal(releasedPinProblems(JSON.stringify(doc, null, 2) + '\n').length, 1);
});

test('an exception must cite a real clause, name an approver and expire', () => {
  const entry = { key: 'k', reason: 'reviewed intentional tightening', clause: 'INV-CONTRACT-032', approver: 'api-owner', expires: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10) };
  assert.deepEqual(validateExceptions({ exceptions: [entry] }), []);
  for (const [patch, word] of [[{ clause: 'INV-CONTRACT-999' }, 'not defined'], [{ approver: '' }, 'approver'], [{ expires: undefined }, 'expires'],
    [{ expires: '2020-01-01' }, 'expired'], [{ expires: '2999-01-01' }, 'days away']]) {
    assert.ok(validateExceptions({ exceptions: [{ ...entry, ...patch }] }).some((p) => p.includes(word)), word);
  }
});

test('CI refuses overridden gate inputs', () => {
  assert.equal(overriddenInputs({ CI: 'true' }, '/tmp/x.json', 'backend/openapi.json').length, 1);
  assert.equal(overriddenInputs({ GITHUB_ACTIONS: 'true' }, 'backend/openapi.released.json', '/tmp/y.json').length, 1);
  assert.equal(overriddenInputs({}, '/tmp/x.json', '/tmp/y.json').length, 0);
});

test('webhooks, callbacks and unreferenced component schemas are compared', () => {
  const op = { responses: { 200: { description: 'ok' } } };
  const base = { openapi: '3.0.0', paths: {}, components: { schemas: { Orphan: { type: 'object' } } } };
  const kindsOf = (a, b) => compareSpecs(a, b).map((f) => f.kind);
  assert.deepEqual(kindsOf({ ...base, webhooks: { hook: { post: op } } }, base), ['removed-path']);
  assert.deepEqual(kindsOf({ ...base, components: { schemas: {} }, paths: { '/a': { get: { ...op, callbacks: { done: { cb: { post: op } } } } } } },
    { ...base, components: { schemas: {} }, paths: { '/a': { get: op } } }), ['removed-callback']);
  assert.deepEqual(kindsOf(base, { ...base, components: { schemas: {} } }), ['removed-schema']);
});

test('round 43 (finding 9): request additionalProperties tightened from open (true or absent) to a typed schema is refused', () => {
  for (const open of [{ additionalProperties: true }, {}]) {
    const next = schema({ additionalProperties: { type: 'string' } });
    assert.deepEqual(kinds(schema(open), next), ['changed-constraint']);
  }
  // Controls: unchanged open, a still-open `{}`, and the same tightening on a response are not request breaks.
  assert.deepEqual(kinds(schema({ additionalProperties: true }), schema({ additionalProperties: true })), []);
  assert.deepEqual(kinds(schema({ additionalProperties: true }), schema({ additionalProperties: {} })), []);
  const released = schema({});
  const next = schema({});
  next.components.schemas.Out.additionalProperties = { type: 'string' };
  assert.deepEqual(kinds(released, next), []);
});

test('round 43 (finding 10): an items schema added to a previously untyped request array is refused', () => {
  const released = schema({});
  released.components.schemas.In.properties.a = { type: 'array' };
  const next = structuredClone(released);
  next.components.schemas.In.properties.a.items = { type: 'string' };
  assert.deepEqual(kinds(released, next), ['changed-constraint']);
  // Controls: an unchanged untyped array, and an empty `items: {}` (still open), are not breaks.
  assert.deepEqual(kinds(released, structuredClone(released)), []);
  const open = structuredClone(released);
  open.components.schemas.In.properties.a.items = {};
  assert.deepEqual(kinds(released, open), []);
  // On a response, adding items strengthens the contract.
  const out = structuredClone(released);
  out.components.schemas.Out.properties.list = { type: 'array' };
  const outNext = structuredClone(out);
  outNext.components.schemas.Out.properties.list.items = { type: 'string' };
  assert.deepEqual(kinds(out, outNext), []);
});
