/**
 * ADR-007 A8: pending-school support was considered and not adopted.
 * Provision -> activate -> administrator first sign-in (2026-12-22 decision).
 * Real snapshot builder, catalogue, decorated handlers and HTTP completion;
 * durable reads and BFF provenance are controlled doubles. No served HTTP,
 * signed-profile selection, provider ceremony or production claim is made.
 */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { BffWebSessionController } from '../auth/bff-web-session.controller';
import { BffMfaChallengeController } from '../auth/web-ceremonies/bff-mfa-challenge.controller';
import { WebSessionMfaCeremonyController } from '../auth/web-ceremonies/mfa-ceremony.controller';
import {
  buildRequestAuthorizationSnapshot,
  type RequestAuthorizationSnapshot,
} from '../auth/request-authorization-snapshot.helper';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import {
  grantStoreFake,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { releaseAuthorityUnavailable } from '../common/guards/preprincipal-unavailable.helper';
import { LocalePolicyLevelStructureController } from '../locale-policy/locale-policy-level-structure.controller';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { buildExecutionRegistry } from './release-authority-execution-registry.helper';
import { uninstalledBootSource } from './release-authority-gate.helper';
import { completeHttpAdmission } from './release-authority-http-completion.helper';

const mockValidatedBff = new WeakSet<object>();
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: object) => mockValidatedBff.has(req),
}));
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '10000000-0000-4000-8000-000000000002';
const SUBJECT = 'school-administrator-1';
const status = {
  controller: BffWebSessionController,
  handler: BffWebSessionController.prototype.status,
  method: 'GET',
  path: '/api/v1/auth/web-session/status',
};
const business = {
  controller: LocalePolicyLevelStructureController,
  handler: LocalePolicyLevelStructureController.prototype.inForce,
  method: 'GET',
  path: '/api/v1/academic/level-structures/in-force',
};
const mfa = [
  {
    controller: BffMfaChallengeController,
    handler: BffMfaChallengeController.prototype.factors,
    method: 'GET',
    path: '/api/v1/auth/web-session/mfa/factors',
  },
  {
    controller: WebSessionMfaCeremonyController,
    handler: WebSessionMfaCeremonyController.prototype.enroll,
    method: 'POST',
    path: '/api/v1/auth/web-session/mfa/enroll',
  },
  {
    controller: WebSessionMfaCeremonyController,
    handler: WebSessionMfaCeremonyController.prototype.verify,
    method: 'POST',
    path: '/api/v1/auth/web-session/mfa/verify',
  },
  {
    controller: BffMfaChallengeController,
    handler: BffMfaChallengeController.prototype.challenge,
    method: 'POST',
    path: '/api/v1/auth/web-session/mfa/challenge',
  },
];
const registry = buildExecutionRegistry(
  RELEASE_CATALOGUE_ENTRIES,
  discoverReleaseControllers([
    BffWebSessionController,
    BffMfaChallengeController,
    WebSessionMfaCeremonyController,
    LocalePolicyLevelStructureController,
  ]),
  'target-1',
);

async function snapshot(
  lifecycle: string,
): Promise<RequestAuthorizationSnapshot> {
  const grants = grantStoreFake();
  seedGrant(grants, {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    principal_id: SUBJECT,
    effective_from: new Date('2026-01-01T00:00:00Z'),
  });
  const prisma = {
    ...requestSnapshotReads({
      tenantId: TENANT,
      roles: [],
      tenant: {
        status: lifecycle,
        is_active: lifecycle !== 'suspended',
        subscription_status: lifecycle === 'active' ? 'active' : 'pending',
      },
    }),
    access_grants: grants.access_grants,
    access_grant_revocations: grants.access_grant_revocations,
    platform_grant_revocations: grants.platform_grant_revocations,
  };
  return buildRequestAuthorizationSnapshot(asPrisma(prisma), {
    subjectId: SUBJECT,
    sessionId: 'session-1',
  });
}

function complete(
  route: typeof status,
  live: RequestAuthorizationSnapshot,
  bff = true,
) {
  const request = {
    method: route.method,
    route: { path: route.path },
    headers: {},
    user: { sub: SUBJECT },
    body: {},
  };
  attachSnapshot(request, live);
  if (bff) mockValidatedBff.add(request);
  const admission = {
    target_key: 'target-1',
    manifest_digest: null,
    generation: 1n,
    operation_id: `backend:${route.method} ${route.path}`,
    stream_bound: null,
  };
  const selected = jest.fn(() => Promise.resolve(admission));
  const reasons: string[] = [];
  const result = completeHttpAdmission(
    {
      ...uninstalledBootSource({ NODE_ENV: 'production' }),
      execution: registry,
    },
    new ExecutionContextHost([request], route.controller, route.handler),
    admission,
    selected,
    (reason) => {
      reasons.push(reason);
      throw releaseAuthorityUnavailable();
    },
  );
  return { result, selected, reasons };
}

async function refuses(
  route: typeof status,
  live: RequestAuthorizationSnapshot,
  bff = true,
) {
  const probe = complete(route, live, bff);
  await expect(probe.result).rejects.toMatchObject({
    status: 503,
    response: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
  });
  expect(probe.reasons).toEqual(['EXECUTION_IDENTITY_UNRESOLVED']);
  expect(probe.selected).not.toHaveBeenCalled();
}

beforeAll(async () => {
  const pending = await snapshot('pending');
  expect(pending).toMatchObject({
    userActive: true,
    tenantActive: false,
    revoked: false,
    sessionRevoked: false,
    tenantId: TENANT,
    leafSchoolId: SCHOOL,
    tenantState: { found: true, status: 'pending', inactive: false },
  });
  for (const route of [status, business, ...mfa]) {
    expect(registry.definitions.get(route.handler)).toMatchObject({
      scope_kind: 'SCHOOL',
      operation_id: `backend:${route.method} ${route.path}`,
    });
  }
});

it.each(['pending', 'restricted'])(
  '%s status and business both refuse at identity before selection on the SAME snapshot',
  async (lifecycle) => {
    const live = await snapshot(lifecycle);
    await refuses(status, live);
    await refuses(business, live);
  },
);

it.each(mfa)('pending does NOT gain MFA bootstrap $path', async (route) => {
  await refuses(route, await snapshot('pending'));
});

it.each(['pending', 'restricted'])(
  'business remains refused at identity for %s',
  async (lifecycle) => {
    await refuses(business, await snapshot(lifecycle));
  },
);
it.each(mfa)('restricted does NOT gain MFA bootstrap $path', async (route) => {
  await refuses(route, await snapshot('restricted'));
});
it.each(['suspended', 'decommissioned', 'cancelled', 'terminated'])(
  'status refuses %s at identity',
  async (lifecycle) => {
    await refuses(status, await snapshot(lifecycle));
  },
);
it.each([
  'revoked',
  'sessionRevoked',
  'userInactive',
  'missingLeaf',
  'missingTenant',
] as const)('status refuses %s', async (reason) => {
  const live = await snapshot('pending');
  await refuses(status, {
    ...live,
    revoked: reason === 'revoked',
    sessionRevoked: reason === 'sessionRevoked',
    userActive: reason !== 'userInactive',
    leafSchoolId: reason === 'missingLeaf' ? null : live.leafSchoolId,
    tenantId: reason === 'missingTenant' ? null : live.tenantId,
  });
});
it('an unproved BFF channel does not gain support identity', async () => {
  await refuses(status, await snapshot('pending'), false);
});
it.each([status, business])(
  'active positive control reaches selection: $path',
  async (route) => {
    const live = await snapshot('active');
    expect(live).toMatchObject({
      userActive: true,
      tenantActive: true,
      tenantId: TENANT,
      leafSchoolId: SCHOOL,
      tenantState: { found: true, status: 'active', inactive: false },
    });
    const probe = complete(route, live);
    await expect(probe.result).resolves.toBeDefined();
    await expect(probe.result).resolves.toMatchObject({
      operation_id: `backend:${route.method} ${route.path}`,
    });
    expect(probe.selected).toHaveBeenCalledTimes(1);
    expect(probe.reasons).toEqual([]);
    expect(probe.selected).toHaveBeenCalledWith(
      `backend:${route.method} ${route.path}`,
      false,
      expect.objectContaining({
        identity: expect.objectContaining({
          scope: {
            kind: 'SCHOOL',
            tenant_id: TENANT,
            leaf_school_id: SCHOOL,
          },
        }),
      }),
    );
  },
);
