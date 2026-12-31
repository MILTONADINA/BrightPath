/**
 * Listing a row makes ReleaseOperationGuard defer, so the ADR-007 gate is what
 * keeps a wave d route closed. This runs the real gate over a verified boot
 * policy and really signed manifests, and checks that no row is on any of the
 * closed lists that serve a route without one.
 */
import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { sha256Digest } from '../../release-authority/release-authority-canonical.helper';
import * as bootPolicyV2 from '../../release-authority/boot-policy-v2.helper';
import {
  controlPlaneOperation,
  isControlPlaneExecution,
} from '../../release-authority/control-plane-execution.helper';
import { prerequisiteRoute } from '../../release-authority/control-plane-prerequisite-admission.helper';
import { firstSchoolPlatformEntry } from '../../release-authority/first-school-platform-execution.helper';
import { RELEASE_AUTHORITY_BOOT } from '../../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../../release-authority/release-authority-store.service';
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
} from '../../release-authority/testing/release-authority.fixtures';
import { INSTALLED_PRE_PRINCIPAL_EXECUTION_IDS } from '../../common/release-pre-principal-ids';
import { WAVE_D_CATALOGUE_ENTRIES } from './wave-d.entries';

const IDS = WAVE_D_CATALOGUE_ENTRIES.map((e) => `backend:${e.binding}`);

const owner = testSigner('owner-wave-d');
const policy = testPolicy(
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
);
const policyBytes = JSON.stringify(policy);
const ARTIFACT = sha256Digest('running-artifact');
const NOW = new Date('2026-06-02T00:00:00Z');

/** A signed, ENABLED publication profile that lists every wave d id. */
function listingEveryRow(): SelectableManifest {
  const base = selectionProfileBody(ARTIFACT, {
    scope: testPublicationScope(TEST_TARGET),
    cohort: null,
    dependencies: {},
  });
  const channels = Object.fromEntries(
    IDS.map((id) => [id, ['BFF_SESSION' as const]]),
  );
  return selectionRow(
    {
      ...base,
      enabled_operations: [...base.enabled_operations, ...IDS],
      credential_channels: { ...base.credential_channels, ...channels },
    },
    'ENABLED',
    sha256Digest(policyBytes),
    owner,
  );
}

async function gateOver(manifests: SelectableManifest[]) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ReleaseAuthorityGate,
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
          catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: new Set(IDS) },
          target: TEST_TARGET,
          artifact_manifest_digest: ARTIFACT,
          execution: { definitions: new Map() },
        },
      },
    ],
  }).compile();
  return moduleRef.get(ReleaseAuthorityGate);
}

class Route {
  handle() {
    return null;
  }
}

function ingress(binding: string) {
  const [method, path] = binding.split(' ');
  const context = new ExecutionContextHost(
    [{ method, route: { path }, headers: {} }],
    Route,
    Route.prototype.handle,
  );
  context.setType('http');
  return context;
}

describe('wave d rows at the release authority gate', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it('is refused at ingress, every row, while no manifest lists it', async () => {
    const gate = await gateOver([]);
    for (const { binding } of WAVE_D_CATALOGUE_ENTRIES) {
      warn.mockClear();
      await expect(gate.admitRestricted(ingress(binding))).rejects.toThrow(
        ServiceUnavailableException,
      );
      // Past boot verification and catalogue membership: not merely broken.
      expect([binding, warn.mock.calls.at(-1)]).toEqual([
        binding,
        ['release_authority_denied_total{reason=NOT_ENABLED}'],
      ]);
    }
  });

  it('opens at ingress only once a signed manifest lists the id', async () => {
    const gate = await gateOver([listingEveryRow()]);
    for (const { binding } of WAVE_D_CATALOGUE_ENTRIES) {
      await expect(gate.admitRestricted(ingress(binding))).resolves.toBe(true);
    }
  });

  it('is on no closed list that serves a route without a manifest', () => {
    for (const entry of WAVE_D_CATALOGUE_ENTRIES) {
      const id = `backend:${entry.binding}`;
      expect([
        entry.binding,
        controlPlaneOperation(id),
        prerequisiteRoute(id),
        isControlPlaneExecution(entry),
        firstSchoolPlatformEntry(entry),
        INSTALLED_PRE_PRINCIPAL_EXECUTION_IDS.includes(id),
      ]).toEqual([entry.binding, null, null, false, false, false]);
    }
  });
});
