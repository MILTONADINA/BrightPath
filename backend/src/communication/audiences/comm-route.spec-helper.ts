import { ServiceUnavailableException, type Type } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { WAVE_D_CATALOGUE_ENTRIES } from '../../release-catalogue/fragments/wave-d.entries';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../../release-catalogue/release-catalogue.tokens';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import * as bootPolicyV2 from '../../release-authority/boot-policy-v2.helper';
import { sha256Digest } from '../../release-authority/release-authority-canonical.helper';
import { RELEASE_AUTHORITY_BOOT } from '../../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../../release-authority/release-authority-store.service';
import { RELEASE_AUTHORITY_GATE } from '../../release-authority/release-authority-gate.helper';
import type { SelectableManifest } from '../../release-authority/release-authority.types';
import {
  selectionProfileBody,
  selectionRow,
} from '../../release-authority/testing/receipted-selection.fixtures';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testPublicationScope,
  testSigner,
  type TestSigner,
} from '../../release-authority/testing/release-authority.fixtures';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';

/** The request a route handler reads, as the HTTP context hands it over. */
export function requestOf(user: Record<string, unknown>): AuthenticatedRequest {
  return new ExecutionContextHost([{ user }])
    .switchToHttp()
    .getRequest<AuthenticatedRequest>();
}

const WAVE_IDS = WAVE_D_CATALOGUE_ENTRIES.map((e) => `backend:${e.binding}`);
const ARTIFACT = sha256Digest('running-artifact');
const NOW = new Date('2026-06-02T00:00:00Z');
const owner = testSigner('owner-wave-d-routes');
/** A well-formed signer that the boot policy does not name. */
const stranger = testSigner('stranger-wave-d-routes');
const policyBytes = JSON.stringify(
  testPolicy(
    [
      {
        signer: owner,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
    ],
    {
      schema: bootPolicyV2.BOOT_POLICY_V2_SCHEMA,
      control_plane_operations: [...bootPolicyV2.CONTROL_PLANE_V2_OPERATIONS],
      runtime: {
        profile_contract_digest: sha256Digest('wave-d-contract'),
        bootstrap_baseline_digest: sha256Digest('wave-d-bootstrap-baseline'),
        bootstrap_contract_digest: sha256Digest('wave-d-bootstrap-contract'),
      },
    },
  ),
);

/** An ENABLED publication manifest over the baseline plus `ids`. */
function manifestListing(
  ids: readonly string[],
  signer: TestSigner = owner,
): SelectableManifest {
  const base = selectionProfileBody(ARTIFACT, {
    scope: testPublicationScope(TEST_TARGET),
    cohort: null,
    dependencies: {},
  });
  return selectionRow(
    {
      ...base,
      enabled_operations: [...base.enabled_operations, ...ids],
      credential_channels: {
        ...base.credential_channels,
        ...Object.fromEntries(ids.map((id) => [id, ['BFF_SESSION' as const]])),
      },
    },
    'ENABLED',
    sha256Digest(policyBytes),
    signer,
  );
}

/**
 * The two global release guards, in the order AppModule registers them, over
 * the real catalogue and the real authority gate. Only the stores are doubles.
 */
async function releaseGuards(manifests: SelectableManifest[]) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ReleaseAdmissionGuard,
      ReleaseOperationGuard,
      ReleaseCatalogueGateService,
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: {
          admittedOperationIds: () => Promise.resolve(new Set<string>()),
        },
      },
      {
        provide: ReleaseDisableStateService,
        useValue: {
          isDisabled: () => Promise.resolve(false),
          isDisabledFresh: () => Promise.resolve(false),
        },
      },
      {
        provide: ReleaseAuthorityStore,
        useValue: {
          snapshot: (target_key: string) =>
            Promise.resolve({
              target_key,
              generation: 1n,
              manifests,
              now: NOW,
            }),
          generation: () => Promise.resolve(1n),
          cohortAssignments: () => Promise.resolve([]),
        },
      },
      {
        provide: RELEASE_AUTHORITY_BOOT,
        useValue: {
          policy_bytes: policyBytes,
          anchor_digest: sha256Digest(policyBytes),
          observation: testObservation({
            catalogue_ids: new Set([
              ...testObservation().catalogue_ids,
              ...[
                ...bootPolicyV2.CONTROL_PLANE_V2_ROUTES,
                ...bootPolicyV2.CONTROL_PLANE_PREREQUISITE_ROUTES,
              ].map(([method, path]) => `backend:${method} ${path}`),
            ]),
          }),
          catalogue: {
            digest: TEST_CATALOGUE_DIGEST,
            ids: new Set(WAVE_IDS),
          },
          target: TEST_TARGET,
          artifact_manifest_digest: ARTIFACT,
          execution: { definitions: new Map() },
        },
      },
    ],
  }).compile();
  const admission = moduleRef.get(ReleaseAdmissionGuard);
  const operation = moduleRef.get(ReleaseOperationGuard);
  return {
    catalogue: moduleRef.get(ReleaseCatalogueGateService),
    denials: jest.spyOn(moduleRef.get(ReleaseAuthorityGate), 'deny'),
    /** True only when both guards let the request through. */
    pass: async (context: ExecutionContextHost) =>
      (await admission.canActivate(context)) &&
      (await operation.canActivate(context)),
  };
}

/**
 * Proves what a production runtime does with one handler: refused with no
 * manifest, with a manifest that lists every other wave d route and with one
 * signed by a stranger; let through only by a signed manifest that lists it.
 * Returns what the catalogue gate says of the exact compiled binding.
 */
export async function releaseRuntimeRefusal(
  controller: Type<object>,
  handler: () => unknown,
) {
  const unlisted = await releaseGuards([]);
  const plain = new ExecutionContextHost([{}], controller, handler);
  plain.setType('http');
  const { binding, verdict } = await unlisted.catalogue.evaluate(plain);
  const id = `backend:${binding}`;
  expect(WAVE_IDS).toContain(id);
  const [method, path] = String(binding).split(' ');
  const context = new ExecutionContextHost(
    [{ method, route: { path }, headers: {} }],
    controller,
    handler,
  );
  context.setType('http');
  const others = WAVE_IDS.filter((other) => other !== id);
  const refusing = [
    unlisted,
    await releaseGuards([manifestListing(others)]),
    await releaseGuards([manifestListing(WAVE_IDS, stranger)]),
  ];
  const admitting = await releaseGuards([manifestListing(WAVE_IDS)]);
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    for (const guards of refusing) {
      await expect(guards.pass(context)).rejects.toThrow(
        ServiceUnavailableException,
      );
      // Refused by the authority gate's own decision, not by a broken harness.
      expect(guards.denials.mock.calls).toEqual([['NOT_ENABLED']]);
    }
    await expect(admitting.pass(context)).resolves.toBe(true);
    expect(admitting.denials).not.toHaveBeenCalled();
  } finally {
    process.env.NODE_ENV = saved;
  }
  return { binding, verdict };
}
