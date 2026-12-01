import assert from 'node:assert/strict';
import { fixtureRestoreProof } from './revert-proof-fixture.mjs';

test('G6.2 API disk fixture rejects a removed request field and restores', (t) => {
  const clean = schema({});
  const violating = structuredClone(clean);
  delete violating.components.schemas.In.properties.b;
  fixtureRestoreProof(t, 'openapi-breaking', violating, clean,
    (current) => kinds(clean, current));
});
import test from 'node:test';

import { readFileSync } from 'node:fs';

import { RELEASED_SHA256, compareSpecs, evaluate, failureSummary, overriddenInputs, releasedPinProblems, selftest, validateExceptions } from './check-openapi-breaking.mjs';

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

// ---------------------------------------------------------------- round 44

const withIn = (patch) => {
  const doc = schema({});
  Object.assign(doc.components.schemas.In.properties, patch);
  return doc;
};

test('round 44 (finding 10): a schema added under a previously unconstrained request schema is refused even without a type', () => {
  const released = withIn({ list: { type: 'array', items: {} }, meta: {} });
  for (const added of [
    { properties: { k: { type: 'string' } } },
    { pattern: '^x$' },
    { minLength: 3 },
    { oneOf: [{ type: 'string' }] },
    { $ref: '#/components/schemas/Out' },
    { enum: ['a'] },
  ]) {
    const inItems = structuredClone(released);
    inItems.components.schemas.In.properties.list.items = added;
    assert.ok(kinds(released, inItems).includes('changed-constraint') || kinds(released, inItems).includes('narrowed-enum') || kinds(released, inItems).includes('changed-type'), JSON.stringify(added));
    const inProp = structuredClone(released);
    inProp.components.schemas.In.properties.meta = added;
    assert.ok(kinds(released, inProp).length > 0, JSON.stringify(added));
  }
  // Controls: descriptive keywords, extensions and the same addition on a response are not request breaks.
  const described = structuredClone(released);
  described.components.schemas.In.properties.list.items = { description: 'rows', 'x-note': 1, example: 'a' };
  assert.deepEqual(kinds(released, described), []);
  const out = withIn({});
  out.components.schemas.Out.properties.meta = {};
  const outNext = structuredClone(out);
  outNext.components.schemas.Out.properties.meta = { properties: { k: { type: 'string' } } };
  assert.deepEqual(kinds(out, outNext), []);
});

test('round 44 (finding 12): header, server, oauth2, structural-keyword, default and parameter-content drift is refused', () => {
  const op = (extra = {}) => ({ responses: { 200: { description: 'ok', ...extra } } });
  const doc = (operation, more = {}) => ({ openapi: '3.0.0', paths: { '/h': { get: operation } }, components: { schemas: {} }, ...more });
  const run = (a, b) => compareSpecs(a, b).map((f) => f.kind);
  // Response headers: required true -> false, and a type change hidden by moving the schema under content.
  const header = (h) => doc(op({ headers: { 'X-A': h } }));
  assert.deepEqual(run(header({ required: true, schema: { type: 'string' } }), header({ schema: { type: 'string' } })), ['response-field-optional']);
  assert.deepEqual(run(header({ schema: { type: 'string' } }), header({ content: { 'text/plain': { schema: { type: 'integer' } } } })), ['changed-type']);
  assert.deepEqual(run(header({ schema: { type: 'string' } }), header({ content: { 'text/plain': { schema: { type: 'string' } } } })), []);
  assert.deepEqual(run(header({ required: true, schema: { type: 'string' } }), header({ required: true, schema: { type: 'string' } })), []);
  // Operation- and path-level servers.
  const served = (opServers, pathServers) => {
    const d = doc({ ...op(), ...(opServers ? { servers: opServers } : {}) });
    if (pathServers) d.paths['/h'].servers = pathServers;
    return d;
  };
  assert.deepEqual(run(served([{ url: 'https://a' }, { url: 'https://b' }]), served([{ url: 'https://a' }])), ['changed-servers']);
  assert.deepEqual(run(served(null, [{ url: 'https://a' }]), served(null, [{ url: 'https://b' }])), ['changed-servers']);
  assert.deepEqual(run(served([{ url: 'https://a' }]), served([{ url: 'https://a' }, { url: 'https://c' }])), []);
  // oauth2 flows (and an OpenID Connect URL).
  const scheme = (flows) => doc(op(), { components: { schemas: {}, securitySchemes: { o: { type: 'oauth2', flows } } } });
  const flow = (tokenUrl, scopes = { read: 'r' }) => ({ clientCredentials: { tokenUrl, scopes } });
  assert.deepEqual(run(scheme(flow('https://a/token')), scheme(flow('https://b/token'))), ['changed-security']);
  assert.deepEqual(run(scheme(flow('https://a/token')), scheme(flow('https://a/token', {}))), ['changed-security']);
  assert.deepEqual(run(scheme(flow('https://a/token')), scheme(flow('https://a/token'))), []);
  // Structural keywords and a request default added where none existed.
  const field = (f) => withIn({ a: { type: 'string', ...f } });
  for (const [key, value] of [['patternProperties', { '^x': { type: 'string' } }], ['propertyNames', { pattern: '^a' }], ['if', { minLength: 1 }], ['dependentRequired', { a: ['b'] }]]) {
    const inObj = (extra) => withIn({ a: { type: 'object', ...extra } });
    assert.deepEqual(run(inObj({}), inObj({ [key]: value })), ['changed-constraint'], key);
  }
  assert.deepEqual(run(field({}), field({ default: 'x' })), ['changed-default']);
  assert.deepEqual(run(field({ default: 'x' }), field({ default: 'x' })), []);
  // A parameter schema under content is compared like one under schema.
  const param = (p) => doc({ ...op(), parameters: [{ name: 'q', in: 'query', ...p }] });
  assert.deepEqual(run(param({ schema: { type: 'string' } }), param({ content: { 'application/json': { schema: { type: 'integer' } } } })), ['changed-type']);
  assert.deepEqual(run(param({ content: { 'application/json': { schema: { type: 'string' } } } }), param({ content: { 'application/json': { schema: { type: 'integer' } } } })), ['changed-type']);
});

test('the closing FAIL line names the fix that matches the failure', () => {
  const exceptionsOnly = failureSummary(0, 2);
  assert.match(exceptionsOnly, /2 problem\(s\) in scripts\/openapi-breaking-exceptions\.json/);
  assert.doesNotMatch(exceptionsOnly, /breaking API change/);
  assert.doesNotMatch(exceptionsOnly, /add a reviewed entry/);
  const breakOnly = failureSummary(3, 0);
  assert.match(breakOnly, /3 breaking API change\(s\).*add a reviewed entry/);
  assert.doesNotMatch(breakOnly, /problem\(s\)/);
  const both = failureSummary(1, 1);
  assert.match(both, /1 breaking API change/);
  assert.match(both, /1 problem\(s\)/);
});
