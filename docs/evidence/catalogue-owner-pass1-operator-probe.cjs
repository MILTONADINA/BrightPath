#!/usr/bin/env node
'use strict';

// Offline evidence probe, not an installed adapter or a release admission bypass.
// Provider authentication/live snapshot reads are synthetic inputs; BFF HTTP
// policy, intake provenance, compiled handlers, catalogue and resolver are real.
// No database, listener, hosted provider, environment file or network is used.
const assert = require('node:assert/strict');
const path = require('node:path');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '../..');
const fromBackend = createRequire(path.join(root, 'backend/package.json'));
fromBackend('ts-node').register({
  project: path.join(root, 'backend/tsconfig.json'),
  transpileOnly: true,
  compilerOptions: { incremental: false },
});
fromBackend('reflect-metadata');
const source = (name) => fromBackend(path.join(root, 'backend/src', name));
const { BffSessionCrypto } = source('auth/bff-session-crypto.helper.ts');
const { BffHttpPolicy, BFF_COOKIE } = source('auth/bff-http-policy.helper.ts');
const { BffRequestIntakeGuard, hasValidatedBffPrincipal } = source(
  'auth/bff-request-intake.guard.ts',
);
const { deriveCredentialChannel } = source('auth/web-credentials/credential-channel.ts');
const { attachSnapshot } = source('auth-ceremonies/authorization-snapshot.helper.ts');
const { RELEASE_CATALOGUE_ENTRIES } = source('release-catalogue/release-catalogue.entries.ts');
const { buildExecutionRegistry } = source(
  'release-authority/release-authority-execution-registry.helper.ts',
);
const { resolveExecutionBoundary } = source(
  'release-authority/release-authority-execution-boundary.helper.ts',
);
const { CONTROL_PLANE_PREREQUISITE_ROUTES } = source(
  'release-authority/boot-policy-v2.helper.ts',
);
const { WebSessionMfaCeremonyController } = source('auth/web-ceremonies/mfa-ceremony.controller.ts');
const { BffMfaChallengeController } = source('auth/web-ceremonies/bff-mfa-challenge.controller.ts');
const { ElevationCeremonyController } = source('auth/web-ceremonies/elevation-ceremony.controller.ts');

const routes = [
  [WebSessionMfaCeremonyController, 'enroll', '/api/v1/auth/web-session/mfa/enroll'],
  [WebSessionMfaCeremonyController, 'verify', '/api/v1/auth/web-session/mfa/verify'],
  [BffMfaChallengeController, 'challenge', '/api/v1/auth/web-session/mfa/challenge'],
  [ElevationCeremonyController, 'elevate', '/api/v1/auth/web-session/elevate'],
];
const registry = buildExecutionRegistry(
  RELEASE_CATALOGUE_ENTRIES,
  routes.map(([metatype, method]) => ({
    metatype,
    handlers: [metatype.prototype[method]],
  })),
  'operator-step-up-test-target',
);
const crypto = new BffSessionCrypto('test-v1', [{
  id: 'test-v1',
  handleKey: Buffer.alloc(32, 1),
  encryptionKey: Buffer.alloc(32, 2),
}]);
const origin = 'https://portal.example.test';
const policy = new BffHttpPolicy(origin, 3600, crypto);
const { handle } = crypto.createHandle();

async function intake(route, tenantId, leafSchoolId) {
  const headers = {
    cookie: `${BFF_COOKIE}=${handle}`,
    origin,
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    'sec-fetch-dest': 'empty',
    'x-bp-csrf': policy.csrfToken(handle),
  };
  const req = {
    method: 'POST',
    route: { path: route },
    headers,
    rawHeaders: Object.entries(headers).flat(),
  };
  const principal = { userId: 'test-user-1', sub: 'test-user-1', tenant_id: tenantId };
  const guard = new BffRequestIntakeGuard(policy, {
    authenticate: async () => principal,
  });
  const context = {
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => ({ set: () => undefined }),
    }),
  };
  assert.equal(await guard.canActivate(context), true);
  assert.equal(hasValidatedBffPrincipal(req), true);
  assert.equal(deriveCredentialChannel(req), 'BFF_SESSION');
  attachSnapshot(req, {
    subjectId: principal.userId,
    tenantId,
    leafSchoolId,
    userActive: true,
    // Deliberately true even for the operator: no tenant-inactive shortcut can
    // explain the refusal; the exact null tenant/leaf still cannot resolve.
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal1',
    revoked: false,
    capabilities: new Set(),
    takenAt: '2026-12-22T04:47:35.000Z',
  });
  return req;
}

async function main() {
  const requireOperatorPath = process.argv.includes('--require-operator-path');
  assert.ok(process.argv.slice(2).every((arg) => arg === '--require-operator-path'));
  let unresolved = 0;
  for (const [controller, method, route] of routes) {
    const handler = controller.prototype[method];
    const definition = registry.definitions.get(handler);
    assert.ok(definition, `missing compiled definition: ${route}`);
    const school = await intake(route, 'test-tenant-1', 'test-school-1');
    const schoolExecution = await resolveExecutionBoundary(registry, handler, school);
    assert.deepEqual(schoolExecution.identity.scope, {
      kind: 'SCHOOL', tenant_id: 'test-tenant-1', leaf_school_id: 'test-school-1',
    });
    const operator = await intake(route, null, null);
    // Caller-supplied scope must not manufacture a durable membership.
    operator.headers['x-tenant-id'] = 'test-tenant-1';
    operator.headers['x-school-id'] = 'test-school-1';
    operator.body = { tenant_id: 'test-tenant-1', school_id: 'test-school-1' };
    try {
      await resolveExecutionBoundary(registry, handler, operator);
      console.log(`OPERATOR_RESOLVED POST ${route}`);
    } catch (error) {
      assert.equal(error.getStatus(), 503);
      assert.equal(error.getResponse().code, 'RELEASE_AUTHORITY_UNAVAILABLE');
      unresolved += 1;
      console.log(`GAP POST ${route} definition_scope=${definition.scope_kind} operator_tenant=null operator_school=null status=503 code=RELEASE_AUTHORITY_UNAVAILABLE`);
    }
  }
  const enrollPrerequisite = CONTROL_PLANE_PREREQUISITE_ROUTES.some(
    ([method, route]) => method === 'POST' && route === routes[0][2],
  );
  console.log(`OBSERVATION enroll_control_plane_prerequisite=${enrollPrerequisite}`);
  console.log(`PASS school_execution_routes=${routes.length}/${routes.length} real_bff_intake=true scope_spoofing_did_not_supply_membership=true`);
  if (requireOperatorPath) {
    if (unresolved > 0) {
      console.error(`FAIL operator-without-school execution admission: ${unresolved}/${routes.length} routes unresolved`);
      process.exitCode = 1;
    } else {
      console.log(`PASS operator-without-school execution admission: ${routes.length}/${routes.length} routes resolved`);
    }
    return;
  }
  assert.equal(unresolved, routes.length, 'the recorded gap changed; rerun the acceptance mode');
  console.log(`PARTIAL operator_execution_routes=0/${routes.length} school_execution_routes=${routes.length}/${routes.length}; release-owner wiring required`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'probe failed');
  process.exitCode = 1;
});