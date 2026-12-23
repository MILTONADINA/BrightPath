/**
 * Wiring wave o (AC4, INV-AUTHZ-043): the wave's routes against the production
 * release authority gate. The global admission guard and ReleaseAuthorityGate
 * are real; only the manifest store is a double, and the boot policy and signed
 * manifest are local test material that no deployment trusts. This is the
 * pre-authentication ingress decision, which is what the guard takes.
 */
import { HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import {
  compiledRoutesOf,
  routeContext,
  type CompiledRoute,
} from '../common/testing/app-module-routes.spec-helper';
import {
  uninstalledBootSource,
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
import {
  deploymentTargetKey,
  type SelectableManifest,
} from '../release-authority/release-authority.types';
import {
  selectionProfileBody,
  TEST_SELECTION_COHORT,
} from '../release-authority/testing/receipted-selection.fixtures';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  manifestDigest,
  signEnvelope,
  testObservation,
  testPolicy,
  testSigner,
} from '../release-authority/testing/release-authority.fixtures';
import { WaveOWiringModule } from './wave-o.wiring.module';

const BASE = '/api/v1/academic-publication/policy';
const WAVE_ROUTES = [
  `GET ${BASE}/current`,
  `GET ${BASE}/drafts/pending`,
  `GET ${BASE}/template`,
  `POST ${BASE}/drafts`,
  `POST ${BASE}/drafts/:id/sign`,
];
const operationId = (binding: string) => `backend:${binding}`;

const owner = testSigner('owner-online-1');
const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);
const ARTIFACT = sha256Digest('running-artifact-manifest');
/** The deployed catalogue lists every wave route; listing admits nothing. */
const CATALOGUE = new Set<string>([
  ...TEST_CATALOGUE_IDS,
  ...WAVE_ROUTES.map(operationId),
]);
const installedBoot: ReleaseAuthorityBootSource = {
  policy_bytes: policyBytes,
  anchor_digest: sha256Digest(policyBytes),
  observation: testObservation(),
  catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: CATALOGUE },
  target: TEST_TARGET,
  artifact_manifest_digest: ARTIFACT,
};

/** A signed, in-window manifest that enables exactly `operations`. */
function signed(operations: string[]): SelectableManifest {
  const body = selectionProfileBody(ARTIFACT, {
    cohort: TEST_SELECTION_COHORT,
    enabled_operations: operations,
    dependencies: {},
    scope: {
      kind: 'TENANT',
      tenant_id: '10000000-0000-4000-8000-00000000000a',
    },
    credential_channels: Object.fromEntries(
      [...CATALOGUE].map((op) => [op, ['BEARER']]),
    ),
  });
  return {
    manifest_digest: manifestDigest(body),
    target_key: deploymentTargetKey(TEST_TARGET),
    state: 'STAGED',
    cohort: body.cohort,
    effective_from: new Date(body.effective_from),
    effective_to: new Date(body.effective_to),
    enabled_operations: body.enabled_operations,
    sequence: body.sequence,
    policy_digest: sha256Digest(policyBytes),
    artifact_manifest_digest: ARTIFACT,
    manifest_bytes: signEnvelope(body, [owner]),
  };
}

const routes = compiledRoutesOf(WaveOWiringModule);
const routeOf = (binding: string): CompiledRoute => {
  const route = routes.find((r) => r.binding === binding);
  if (!route) throw new Error(`the module serves no ${binding}`);
  return route;
};

/** `SERVED`, or the status of the refusing guard. */
async function decide(
  binding: string,
  boot: ReleaseAuthorityBootSource,
  manifests: SelectableManifest[],
): Promise<'SERVED' | number> {
  const compiled = await Test.createTestingModule({
    providers: [
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
      {
        provide: ReleaseAuthorityStore,
        useValue: {
          snapshot: (target_key: string) =>
            Promise.resolve({
              target_key,
              generation: 0n,
              manifests,
              now: new Date('2026-06-02T00:00:00Z'),
            }),
        },
      },
    ],
  }).compile();
  const guard = new ReleaseAdmissionGuard(
    new Reflector(),
    undefined,
    undefined,
    compiled.get(ReleaseAuthorityGate),
  );
  const method = binding.slice(0, binding.indexOf(' '));
  try {
    await guard.canActivate(routeContext(routeOf(binding), { method }));
    return 'SERVED';
  } catch (error) {
    if (error instanceof HttpException) return error.getStatus();
    throw error;
  }
}

describe('AC4 wave o routes behind the production release authority gate', () => {
  const saved = { ...process.env };
  beforeAll(() => {
    process.env.NODE_ENV = 'production';
  });
  afterAll(() => {
    process.env = saved;
  });

  it.each(WAVE_ROUTES)(
    'refuses %s while no boot policy is installed',
    async (b) => {
      await expect(
        decide(b, uninstalledBootSource({}), [signed([operationId(b)])]),
      ).resolves.toBe(503);
    },
  );

  it.each(WAVE_ROUTES)(
    'refuses %s when the signed manifest does not enable it',
    async (b) => {
      const others = WAVE_ROUTES.filter((r) => r !== b).map(operationId);

      await expect(decide(b, installedBoot, [signed(others)])).resolves.toBe(
        503,
      );
    },
  );

  it.each(WAVE_ROUTES)(
    'would see a planted admission of %s: the same check then reports SERVED',
    async (b) => {
      await expect(
        decide(b, installedBoot, [signed([operationId(b)])]),
      ).resolves.toBe('SERVED');
    },
  );
});
