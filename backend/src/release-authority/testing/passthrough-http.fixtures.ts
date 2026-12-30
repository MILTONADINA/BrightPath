/** INV-AUTHZ-043: synthetic authority/store only; real gate, fence and HTTP. */
import type { Type } from '@nestjs/common';
import { discoverReleaseControllers } from '../../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { handlerBindings } from '../../release-catalogue/release-catalogue-binding.helper';
import { sha256Digest } from '../release-authority-canonical.helper';
import { buildExecutionRegistry } from '../release-authority-execution-registry.helper';
import type { ReleaseAuthorityBootSource } from '../release-authority-gate.helper';
import { deploymentTargetKey } from '../release-authority.types';
import { selectionBaseline } from './receipted-selection.fixtures';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_PRE_PRINCIPAL_OPS,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from './release-authority.fixtures';

export function passthroughAuthority(
  controllers: Type[],
  syntheticSiblingAdapters = false,
) {
  const owner = testSigner('TEST-passthrough-owner');
  const policyBytes = JSON.stringify(
    testPolicy([
      {
        signer: owner,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
    ]),
  );
  const artifact = sha256Digest('TEST-passthrough-artifact');
  const targetKey = deploymentTargetKey(TEST_TARGET);
  let maxBytes: number | null = 4096;
  let chunkBytes = 1024;
  const execution = buildExecutionRegistry(
    RELEASE_CATALOGUE_ENTRIES,
    discoverReleaseControllers(controllers),
    targetKey,
  );
  const enabled = [...TEST_PRE_PRINCIPAL_OPS];
  // Response-shape tests ONLY: production has no such ceremony adapters.
  // Do not mistake synthetic admission for an installed prerequisite path.
  if (syntheticSiblingAdapters) {
    const definitions = new Map(execution.definitions);
    for (const controller of discoverReleaseControllers(controllers)) {
      for (const handler of controller.handlers) {
        if (typeof handler !== 'function') continue;
        for (const binding of handlerBindings(controller.metatype, handler)) {
          const op = `backend:${binding}`;
          // Explicit synthetic response-ownership mode replaces even installed
          // BFF definitions. Real auth/profile tests never enable this mode.
          if (
            definitions.has(handler) &&
            !RELEASE_CATALOGUE_ENTRIES.some(
              (entry) =>
                entry.binding === binding &&
                entry.operation_class === 'AUTHENTICATION_BFF' &&
                entry.scope_kind === 'TENANT_SCHOOL',
            )
          )
            continue;
          enabled.push(op);
          definitions.set(handler, {
            operation_id: op,
            kind: 'HTTP',
            scope_kind: 'PUBLICATION',
            authentication: 'PUBLIC',
            dependencies: [],
            resolve: () =>
              Promise.resolve({
                scope: { kind: 'PUBLICATION', publication_id: targetKey },
                authentication: 'PUBLIC',
                checks: 'PERMITTED',
                surface_channel: {
                  surface: 'PORTAL',
                  channel: 'web-production',
                },
              }),
          });
        }
      }
    }
    execution.definitions = definitions;
  }
  const boot: ReleaseAuthorityBootSource = {
    policy_bytes: policyBytes,
    anchor_digest: sha256Digest(policyBytes),
    observation: testObservation(),
    catalogue: {
      digest: TEST_CATALOGUE_DIGEST,
      ids: new Set([
        ...RELEASE_CATALOGUE_ENTRIES.map((e) => `backend:${e.binding}`),
        ...enabled,
      ]),
    },
    target: TEST_TARGET,
    artifact_manifest_digest: artifact,
    execution,
  };
  const store = {
    snapshot: () => {
      const bound = maxBytes;
      return Promise.resolve({
        target_key: targetKey,
        generation: 0n,
        manifests: [
          selectionBaseline(artifact, sha256Digest(policyBytes), owner, {
            enabled_operations: enabled,
            stream_bounds:
              bound === null
                ? {}
                : Object.fromEntries(
                    enabled.map((op) => [
                      op,
                      { max_bytes: bound, chunk_bytes: chunkBytes },
                    ]),
                  ),
          }),
        ],
        now: new Date('2026-06-02T00:00:00Z'),
      });
    },
    generation: () => Promise.resolve(0n),
    cohortAssignments: () => Promise.resolve([]),
  };
  return {
    boot,
    store,
    setBound: (n: number | null, chunk = 1024) => {
      maxBytes = n;
      chunkBytes = chunk;
    },
  };
}
