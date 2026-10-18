import assert from 'node:assert/strict';
import test from 'node:test';

import { readFileSync } from 'node:fs';

import { RELEASED_SHA256, compareSpecs, evaluate, releasedPinProblems, selftest } from './check-openapi-breaking.mjs';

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
    exceptions: [{ key: reviewed.key, reason: 'reviewed intentional tightening', clause: 'INV-CONTRACT-032' }],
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
