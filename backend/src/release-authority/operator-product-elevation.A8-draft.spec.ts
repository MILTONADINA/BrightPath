/**
 * ADR-007 A8 draft B. The proposed binding does NOT exist today: expected
 * failures require its compiled handler AND its real installed definition,
 * never a fake catalogue entry/controller/resolver. All platform-binding
 * negative cases currently stop at that missing-binding assertion; they are
 * requirements, not evidence of an implemented platform authorization guard.
 */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ElevationCeremonyController } from '../auth/web-ceremonies/elevation-ceremony.controller';
import {
  attachSnapshot,
  buildAuthorizationSnapshot,
} from '../auth-ceremonies/authorization-snapshot.helper';
import { releaseAuthorityUnavailable } from '../common/guards/preprincipal-unavailable.helper';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { prerequisiteBinding } from './control-plane-prerequisite-binding.helper';
import { buildExecutionRegistry } from './release-authority-execution-registry.helper';
import { resolveExecutionBoundary } from './release-authority-execution-boundary.helper';
import { uninstalledBootSource } from './release-authority-gate.helper';
import { completeHttpAdmission } from './release-authority-http-completion.helper';

const mockValidatedBff = new WeakSet<object>();
const mockSessions = new WeakMap<object, string>();
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: object) => mockValidatedBff.has(req),
}));
jest.mock('../auth/bff-session-authenticator', () => ({
  bffSessionIdOf: (principal: object) => mockSessions.get(principal) ?? null,
}));
const BINDING = 'POST /api/v1/auth/web-session/platform/elevate';
const controllers = discoverReleaseControllers([ElevationCeremonyController]);
const registry = buildExecutionRegistry(
  RELEASE_CATALOGUE_ENTRIES,
  controllers,
  'target-1',
);
const schoolHandler = ElevationCeremonyController.prototype.elevate;

async function principal(
  options: { school?: boolean; revoked?: boolean; bff?: boolean } = {},
) {
  const user = { sub: 'principal-1' };
  const request = {
    method: 'POST',
    route: { path: '/api/v1/auth/web-session/platform/elevate' },
    headers: {},
    user,
    body: { purpose: 'PLATFORM_TENANT_LIFECYCLE' },
  };
  // The authenticated account/session boundary is doubled as in diagnosis §6.
  // Live operator grants and password/TOTP are independently rechecked by the
  // existing ElevationProofCeremony, not fabricated by this identity probe.
  const live = await buildAuthorizationSnapshot(
    {
      user: () =>
        Promise.resolve({
          active: true,
          tenantId: options.school ? 'tenant-1' : null,
        }),
      tenant: () => Promise.resolve({ active: true, subscriptionActive: true }),
      grants: () => Promise.resolve([]),
      revoked: () => Promise.resolve(options.revoked === true),
    },
    {
      subjectId: user.sub,
      assurance: 'aal1',
      leafSchoolId: options.school ? 'school-1' : null,
    },
  );
  attachSnapshot(request, live);
  if (options.bff !== false) {
    mockValidatedBff.add(request);
    mockSessions.set(user, 'session-1');
  }
  return request;
}

function platformBinding() {
  const handler = controllers
    .flatMap((controller) => controller.handlers)
    .find((candidate) =>
      handlerBindings(ElevationCeremonyController, candidate).includes(BINDING),
    );
  // This exact assertion is today's expected gap, not an import/TypeError.
  expect(handler).toBeDefined();
  if (typeof handler !== 'function')
    throw new Error('A8 draft platform binding is not installed');
  const definition = registry.definitions.get(handler);
  expect(definition).toMatchObject({
    operation_id: `backend:${BINDING}`,
    scope_kind: 'CONTROL_PLANE',
    authentication: 'USER',
  });
  if (!definition)
    throw new Error('A8 draft platform execution definition is not installed');
  return { handler, definition };
}

beforeAll(() => {
  expect(registry.definitions.get(schoolHandler)).toMatchObject({
    scope_kind: 'SCHOOL',
    operation_id: 'backend:POST /api/v1/auth/web-session/elevate',
  });
  expect(
    prerequisiteBinding({ purpose: 'PLATFORM_TENANT_LIFECYCLE' }),
  ).toBeNull();
});

it.failing(
  'A8-B tenant-less purpose-only operator elevation resolves CONTROL_PLANE and reaches selection; SCHOOL still refuses it',
  async () => {
    const request = await principal();
    await expect(
      resolveExecutionBoundary(registry, schoolHandler, request),
    ).rejects.toMatchObject({ status: 503 });
    const { handler } = platformBinding();
    const admission = {
      target_key: 'target-1',
      manifest_digest: null,
      generation: 1n,
      operation_id: `backend:${BINDING}`,
      stream_bound: null,
    };
    const selected = jest.fn(() => Promise.resolve(admission));
    const result = completeHttpAdmission(
      {
        ...uninstalledBootSource({ NODE_ENV: 'production' }),
        execution: registry,
      },
      new ExecutionContextHost([request], ElevationCeremonyController, handler),
      admission,
      selected,
      () => {
        throw releaseAuthorityUnavailable();
      },
    );
    await expect(result).resolves.toEqual(admission);
    expect(selected).toHaveBeenCalledWith(
      `backend:${BINDING}`,
      false,
      expect.objectContaining({
        identity: {
          scope: { kind: 'CONTROL_PLANE', target_key: 'target-1' },
          surface_channel: { surface: 'PORTAL', channel: 'web-production' },
          authentication: 'USER',
          checks: 'PERMITTED',
        },
      }),
    );
  },
);

it.failing(
  'A8-B school principal is refused on the separate platform binding',
  async () => {
    const request = await principal({ school: true });
    // Non-vacuous counterpart: the same principal resolves on the old SCHOOL route.
    await expect(
      resolveExecutionBoundary(registry, schoolHandler, request),
    ).resolves.toMatchObject({
      identity: {
        scope: {
          kind: 'SCHOOL',
          tenant_id: 'tenant-1',
          leaf_school_id: 'school-1',
        },
      },
    });
    const { handler } = platformBinding();
    await expect(
      resolveExecutionBoundary(registry, handler, request),
    ).rejects.toMatchObject({ status: 503 });
  },
);

it.failing.each([{ revoked: true }, { bff: false }])(
  'A8-B platform identity refuses $revoked / $bff',
  async (options) => {
    const { handler } = platformBinding();
    await expect(
      resolveExecutionBoundary(registry, handler, await principal(options)),
    ).rejects.toMatchObject({ status: 503 });
  },
);

it('current purpose-only operator request refuses at identity before selection on SCHOOL', async () => {
  const request = await principal();
  request.route.path = '/api/v1/auth/web-session/elevate';
  const selected = jest.fn();
  const reasons: string[] = [];
  await expect(
    completeHttpAdmission(
      {
        ...uninstalledBootSource({ NODE_ENV: 'production' }),
        execution: registry,
      },
      new ExecutionContextHost(
        [request],
        ElevationCeremonyController,
        schoolHandler,
      ),
      {
        target_key: 'target-1',
        manifest_digest: null,
        generation: 1n,
        operation_id: 'backend:POST /api/v1/auth/web-session/elevate',
        stream_bound: null,
      },
      selected,
      (reason) => {
        reasons.push(reason);
        throw releaseAuthorityUnavailable();
      },
    ),
  ).rejects.toMatchObject({
    status: 503,
    response: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
  });
  expect(reasons).toEqual(['EXECUTION_IDENTITY_UNRESOLVED']);
  expect(selected).not.toHaveBeenCalled();
});
it('the original school elevation keeps its SCHOOL identity positive control', async () => {
  await expect(
    resolveExecutionBoundary(
      registry,
      schoolHandler,
      await principal({ school: true }),
    ),
  ).resolves.toMatchObject({
    identity: {
      scope: {
        kind: 'SCHOOL',
        tenant_id: 'tenant-1',
        leaf_school_id: 'school-1',
      },
    },
  });
});
