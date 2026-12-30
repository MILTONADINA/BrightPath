/**
 * ADR-007 section 7 (signed): "This ADR admits exactly three operations as
 * `PRE_PRINCIPAL` ... No other operation is `PRE_PRINCIPAL` until an amendment
 * of this ADR names its id".
 *
 * By behaviour over the BUILT route table (`operation-catalogue.json` is
 * generated from the compiled controllers, one row per route): the real
 * ReleaseAuthorityGate, in production mode, with a signed TEST baseline that
 * enables exactly the three, is asked about every route with no principal.
 * Exactly three routes are admitted; every other route (version check,
 * contact, OAuth callback, recovery, setup, invitation, MFA, health details,
 * and the rest) answers the registered 503. The list of admitted routes is
 * enumerated from the answers, not from a list in this file.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ExecutionContext } from '@nestjs/common';
import { ServiceUnavailableException } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { sha256Digest } from './release-authority-canonical.helper';
import { buildExecutionRegistry } from './release-authority-execution-registry.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
  catalogueOperationIdForRoute,
} from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { deploymentTargetKey } from './release-authority.types';
import { selectionBaseline } from './testing/receipted-selection.fixtures';
import {
  TEST_PRE_PRINCIPAL_OPS,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

interface BuiltRoute {
  id: string;
  surface: string;
  method: string;
  path: string;
}

const built = JSON.parse(
  readFileSync(join(__dirname, '../../operation-catalogue.json'), 'utf8'),
) as { operations: BuiltRoute[] };
const httpRoutes = built.operations.filter(
  (op) => op.surface === 'backend-http',
);

/** ADR-007 section 7, as signed: the three, written out, not read from the code. */
const SIGNED_THREE = [
  'backend:POST /api/v1/auth/web-session/login',
  'backend:POST /api/v1/auth/web-session/refresh',
  'backend:POST /api/v1/auth/web-session/logout',
];

const owner = testSigner('route-census-owner-1');
const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);
const ARTIFACT = sha256Digest('route-census-artifact');
const POLICY_DIGEST = sha256Digest(policyBytes);

const boot: ReleaseAuthorityBootSource = {
  policy_bytes: policyBytes,
  anchor_digest: sha256Digest(policyBytes),
  observation: testObservation(),
  catalogue: {
    digest: sha256Digest('route-census-catalogue'),
    ids: new Set<string>([
      ...built.operations.map((op) => op.id),
      ...TEST_PRE_PRINCIPAL_OPS,
    ]),
  },
  target: TEST_TARGET,
  artifact_manifest_digest: ARTIFACT,
  execution: buildExecutionRegistry(
    RELEASE_CATALOGUE_ENTRIES,
    [],
    deploymentTargetKey(TEST_TARGET),
  ),
};
const store = {
  snapshot: async (target_key: string) => ({
    target_key,
    generation: 0n,
    manifests: [
      selectionBaseline(ARTIFACT, POLICY_DIGEST, owner, {
        stream_bounds: Object.fromEntries(
          TEST_PRE_PRINCIPAL_OPS.map((op) => [
            op,
            { max_bytes: 4096, chunk_bytes: 1024 },
          ]),
        ),
      }),
    ],
    now: new Date('2026-06-02T00:00:00Z'),
  }),
  generation: async () => 0n,
  cohortAssignments: async () => [],
};

class RouteHandlerClass {}
function routeHandler(): void {}

function anonymousContext(method: string, path: string): ExecutionContext {
  const request = { method, route: { path } };
  return new ExecutionContextHost(
    [request, {}, () => undefined],
    RouteHandlerClass,
    routeHandler,
  );
}

async function makeGate(): Promise<ReleaseAuthorityGate> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      { provide: ReleaseAuthorityStore, useValue: store },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
      ReleaseAuthorityGate,
    ],
  }).compile();
  return moduleRef.get(ReleaseAuthorityGate);
}

describe('ADR-007 section 7: exactly three routes are served without a principal (built route table)', () => {
  const original = { ...process.env };
  beforeAll(() => {
    process.env.NODE_ENV = 'production';
  });
  afterAll(() => {
    process.env = original;
  });

  it('the built route table is large and every row maps to the gate id', () => {
    expect(httpRoutes.length).toBeGreaterThan(3000);
    for (const op of httpRoutes)
      expect(catalogueOperationIdForRoute(op.method, op.path)).toBe(op.id);
  });

  it('admits exactly the three execution ids and refuses every other route with the registered 503', async () => {
    const gate = await makeGate();
    const admitted: string[] = [];
    const refusedBodies = new Set<string>();
    for (const op of httpRoutes) {
      try {
        await gate.admitRestricted(anonymousContext(op.method, op.path));
        admitted.push(op.id);
      } catch (error) {
        expect(error).toBeInstanceOf(ServiceUnavailableException);
        refusedBodies.add(
          JSON.stringify((error as ServiceUnavailableException).getResponse()),
        );
      }
    }
    expect([...admitted].sort()).toEqual([...SIGNED_THREE].sort());
    expect([...refusedBodies]).toEqual([
      JSON.stringify(releaseAuthorityUnavailable().getResponse()),
    ]);
  });

  it.each([
    ['version check', 'GET', /version/i],
    ['contact', 'POST', /contact/i],
    ['OAuth callback', 'POST', /oauth|callback/i],
    ['recovery', 'POST', /recover/i],
    ['setup', 'POST', /setup/i],
    ['invitation', 'POST', /invit/i],
    ['MFA', 'POST', /mfa/i],
    ['health details', 'GET', /health/i],
  ] as const)(
    'the %s routes exist in the built table and none is admitted without a principal',
    async (_name, _method, pattern) => {
      const gate = await makeGate();
      const rows = httpRoutes.filter((op) => pattern.test(op.path));
      expect(rows.length).toBeGreaterThan(0);
      for (const op of rows) {
        await expect(
          gate.admitRestricted(anonymousContext(op.method, op.path)),
        ).rejects.toBeInstanceOf(ServiceUnavailableException);
      }
    },
  );
});
