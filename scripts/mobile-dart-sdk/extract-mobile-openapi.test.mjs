import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { extractMobileOpenApi } from './extract-mobile-openapi.mjs';

const canonical = JSON.parse(
  readFileSync(new URL('../../backend/openapi.json', import.meta.url), 'utf8'),
);

test('mobile slice contains bounded authenticated grades and event contracts', () => {
  const mobile = extractMobileOpenApi(canonical);
  assert.deepEqual(Object.keys(mobile.paths).sort(), [
    '/attendance/configured-sessions/{id}/commit',
    '/attendance/configured-sessions/{id}/commits',
    '/events',
    '/grades/bulk-upsert',
  ]);
  const events = mobile.paths['/events'].get;
  assert.equal(events.operationId, 'EventsController_list');
  assert.deepEqual(events.security, [{ 'supabase-jwt': [] }]);
  assert.ok(mobile.components.schemas.EventFeedResponseDto);
  assert.ok(mobile.components.schemas.EventFeedItemDto);
  assert.ok(mobile.components.schemas.BrightPathResponseMeta);
  // The role vocabulary is published as a closed enum, so Flutter's parity
  // test compares against generated values rather than a hand copy.
  assert.ok(Array.isArray(mobile.components.schemas.AppRole.enum));
  assert.ok(mobile.components.schemas.AppRole.enum.includes('platform_admin'));
});

test('mobile slice adds no operation for the AppRole schema root', () => {
  const mobile = extractMobileOpenApi(canonical);
  assert.deepEqual(Object.keys(mobile.paths).sort(), [
    '/attendance/configured-sessions/{id}/commit',
    '/attendance/configured-sessions/{id}/commits',
    '/events',
    '/grades/bulk-upsert',
  ]);
});

test('mobile slice fails closed when the AppRole schema is missing', () => {
  const mutated = structuredClone(canonical);
  delete mutated.components.schemas.AppRole;

  assert.throws(
    () => extractMobileOpenApi(mutated),
    /Canonical OpenAPI spec has no schema AppRole/,
  );
});

test('mobile slice rejects a weakened event page bound', () => {
  const mutated = structuredClone(canonical);
  const limit = mutated.paths['/api/v1/events'].get.parameters.find(
    (parameter) => parameter.name === 'limit',
  );
  limit.schema.maximum = 1000;

  assert.throws(
    () => extractMobileOpenApi(mutated),
    /cursor\/page bounds changed/,
  );
});

test('mobile slice rejects an unauthenticated event operation', () => {
  const mutated = structuredClone(canonical);
  mutated.paths['/api/v1/events'].get.security = [];

  assert.throws(
    () => extractMobileOpenApi(mutated),
    /no longer protected by supabase-jwt/,
  );
});

test('mobile slice preserves the canonical attendance aggregate operation', () => {
  const mobile = extractMobileOpenApi(canonical);
  const route = '/attendance/configured-sessions/{id}/commits';
  assert.deepEqual(mobile.paths[route].post,
    canonical.paths[`/api/v1${route}`].post);
  assert.ok(mobile.components.schemas.CommitConfiguredSessionDto);
  assert.ok(mobile.components.schemas.CommitMarkDto);
});

test('mobile slice rejects an unauthenticated attendance commit', () => {
  const mutated = structuredClone(canonical);
  mutated.paths['/api/v1/attendance/configured-sessions/{id}/commits'].post.security = [];
  assert.throws(() => extractMobileOpenApi(mutated), /no longer protected by supabase-jwt/);
});

test('mobile slice rejects an attendance operation identity change', () => {
  const mutated = structuredClone(canonical);
  mutated.paths['/api/v1/attendance/configured-sessions/{id}/commits'].post.operationId = 'Other';
  assert.throws(() => extractMobileOpenApi(mutated), /operationId changed/);
});

test('mobile slice preserves the canonical committed-effect identity read', () => {
  const mobile = extractMobileOpenApi(canonical);
  const route = '/attendance/configured-sessions/{id}/commit';
  assert.deepEqual(mobile.paths[route].get,
    canonical.paths[`/api/v1${route}`].get);
  assert.ok(mobile.components.schemas.CommittedSessionViewDto);
  assert.ok(mobile.components.schemas.CommittedMarkVersionDto);
});

test('mobile slice rejects an unauthenticated committed-effect read', () => {
  const mutated = structuredClone(canonical);
  mutated.paths['/api/v1/attendance/configured-sessions/{id}/commit'].get.security = [];
  assert.throws(() => extractMobileOpenApi(mutated), /no longer protected by supabase-jwt/);
});

test('mobile slice rejects a committed-effect read without the receipt envelope', () => {
  const mutated = structuredClone(canonical);
  const get = mutated.paths['/api/v1/attendance/configured-sessions/{id}/commit'].get;
  get.responses['200'].content['application/json'].schema.properties.data.$ref =
    '#/components/schemas/PageMetaDto';
  assert.throws(() => extractMobileOpenApi(mutated), /CommittedSessionViewDto envelope/);
});
