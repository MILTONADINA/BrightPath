import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BffHttpPolicy, BFF_COOKIE } from '../auth/bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import type { BffSessionAuthenticator } from '../auth/bff-session-authenticator';
import {
  attachSnapshot,
  type AuthorizationSnapshot,
} from '../auth-ceremonies/authorization-snapshot.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { buildExecutionRegistry } from '../release-authority/release-authority-execution-registry.helper';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
import {
  deploymentTargetKey,
  type TaggedProfileScope,
} from '../release-authority/release-authority.types';
import {
  selectionAssignment,
  selectionProfileBody,
  selectionRow,
  TEST_SELECTION_COHORT,
} from '../release-authority/testing/receipted-selection.fixtures';
import {
  TEST_TARGET,
  TEST_CATALOGUE_DIGEST,
  testObservation,
  testPolicy,
  testSigner,
} from '../release-authority/testing/release-authority.fixtures';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import type { DiscoveredController } from './release-catalogue-binding.helper';

export const SCHOOL_SCOPE = {
  kind: 'SCHOOL',
  tenant_id: 'tenant-a',
  leaf_school_id: 'school-a',
} as const;
export const TARGET = deploymentTargetKey(TEST_TARGET);
export const ORIGIN = 'https://portal.example.test';
type Principal = Awaited<ReturnType<BffSessionAuthenticator['authenticate']>>;

export function principal(
  subjectId: string,
  tenantId: string | null,
): Principal {
  return {
    sub: subjectId,
    userId: subjectId,
    email: `${subjectId}@example.test`,
    role: 'authenticated',
    tenant_id: tenantId,
    tenant_lifecycle: undefined,
    mustChangePassword: false,
    sessionId: 'session-1',
    iat: undefined,
    exp: undefined,
    amr: [],
    appMetadata: {},
    userMetadata: {},
    actorSub: undefined,
    impersonationSessionId: undefined,
  };
}

export function snapshot(
  subjectId = 'user-a',
  changes: Partial<AuthorizationSnapshot> = {},
): AuthorizationSnapshot {
  return {
    subjectId,
    tenantId: 'tenant-a',
    leafSchoolId: 'school-a',
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal2',
    revoked: false,
    capabilities: new Set(),
    takenAt: '2026-06-02T00:00:00Z',
    ...changes,
  };
}

export function bffFixture(
  current: Principal = principal('user-a', 'tenant-a'),
) {
  const crypto = new BffSessionCrypto('test-1', [
    {
      id: 'test-1',
      handleKey: Buffer.alloc(32, 1),
      encryptionKey: Buffer.alloc(32, 2),
    },
  ]);
  const policy = new BffHttpPolicy(ORIGIN, 3600, crypto);
  const handle = crypto.createHandle().handle;
  const intake = new BffRequestIntakeGuard(policy, {
    authenticate: () => Promise.resolve(current),
  });
  const headers = {
    cookie: `${BFF_COOKIE}=${handle}`,
    origin: ORIGIN,
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    'sec-fetch-dest': 'empty',
    'x-bp-csrf': policy.csrfToken(handle),
  };
  return { intake, headers };
}

export async function requestContext(
  controller: { new (...args: never[]): object },
  handler: CallableFunction,
  binding: string,
  authority = snapshot(),
) {
  const [method, path] = binding.split(' ');
  const bff = bffFixture(principal(authority.subjectId, authority.tenantId));
  const req = {
    method,
    route: { path },
    headers: { ...bff.headers },
    rawHeaders: Object.entries(bff.headers).flat(),
  };
  const context = new ExecutionContextHost(
    [req, { set: jest.fn() }],
    controller,
    handler,
  );
  await bff.intake.canActivate(context);
  attachSnapshot(req, authority);
  return context;
}

export function signedGate(
  scope: TaggedProfileScope,
  entries: readonly CatalogueEntry[],
  controllers: readonly DiscoveredController[],
  omitted?: string,
) {
  const owner = testSigner('test-owner-1');
  const policy = JSON.stringify(
    testPolicy([
      {
        signer: owner,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
    ]),
  );
  const digest = sha256Digest(policy);
  const artifact = sha256Digest('catalogue-owner-pass1-artifact');
  const ids = entries.map((entry) => `backend:${entry.binding}`);
  const enabled = ids.filter((id) => id !== omitted);
  const body = selectionProfileBody(artifact, {
    scope,
    cohort: scope.kind === 'PUBLICATION' ? null : TEST_SELECTION_COHORT,
    enabled_operations: enabled,
    dependencies: {},
    credential_channels: Object.fromEntries(
      enabled.map((id) => [id, ['BFF_SESSION']]),
    ),
  });
  let generation = 1n;
  const store = {
    snapshot: () =>
      Promise.resolve({
        target_key: TARGET,
        generation,
        manifests: [
          selectionRow(
            body,
            scope.kind === 'PUBLICATION' ? 'ENABLED' : 'STAGED',
            digest,
            owner,
          ),
        ],
        now: new Date('2026-06-02T00:00:00Z'),
      }),
    generation: () => Promise.resolve(generation),
    cohortAssignments: () =>
      Promise.resolve(
        scope.kind === 'PUBLICATION' ? [] : [selectionAssignment(scope)],
      ),
  };
  const gate = new ReleaseAuthorityGate(
    Object.assign(new ReleaseAuthorityStore(asPrisma({})), store),
    {
      policy_bytes: policy,
      anchor_digest: digest,
      observation: testObservation(),
      catalogue: {
        digest: TEST_CATALOGUE_DIGEST,
        ids: new Set([...ids, ...body.enabled_operations]),
      },
      target: TEST_TARGET,
      artifact_manifest_digest: artifact,
      execution: buildExecutionRegistry(entries, controllers, TARGET),
    },
  );
  return {
    gate,
    advanceFence: () => {
      generation += 1n;
    },
  };
}
