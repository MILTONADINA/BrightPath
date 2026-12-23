/**
 * The real ADR-007 authority gate over a signed school manifest, for HTTP
 * specs of listed routes. The keys, boot policy, manifest and store are TEST
 * doubles: nothing here admits, enables or activates anything.
 */
import {
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
  type Type,
} from '@nestjs/common';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
import {
  buildExecutionRegistry,
  executionOperationId,
} from '../release-authority/release-authority-execution-registry.helper';
import { ReleaseAuthorityFenceInterceptor } from '../release-authority/release-authority-fence.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  type ReleaseAuthorityBootSource,
} from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import {
  deploymentTargetKey,
  type SelectableManifest,
} from '../release-authority/release-authority.types';
import {
  selectionAssignment,
  selectionRow,
  TEST_SELECTION_COHORT,
} from '../release-authority/testing/receipted-selection.fixtures';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testProfileBody,
  testSigner,
} from '../release-authority/testing/release-authority.fixtures';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';

/** The header a spec's mocked BFF intake reads; without it the channel is BEARER. */
export const BFF_TEST_HEADERS = { 'x-test-channel': 'bff' };

/** What the authentication boundary leaves on a school user's request. */
export function attachSchoolSnapshot(
  request: object,
  subjectId: string,
  tenantId: string,
  leafSchoolId: string,
) {
  attachSnapshot(request, {
    subjectId,
    tenantId,
    leafSchoolId,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal2',
    revoked: false,
    capabilities: new Set<string>(),
    takenAt: '2026-06-02T00:00:00.000Z',
  });
}

/** Runs after the fence's stage two, so it records only admitted handlers. */
export class AdmittedHandlers implements NestInterceptor {
  readonly reached: string[] = [];
  intercept(context: ExecutionContext, next: CallHandler) {
    this.reached.push(
      `${context.getClass().name}.${context.getHandler().name}`,
    );
    return next.handle();
  }
}

export function signedReleaseGate(
  controllers: Type<object>[],
  tenantId: string,
  leafSchoolId: string,
) {
  const discovered = discoverReleaseControllers(controllers);
  const bindings = discovered.flatMap((controller) =>
    controller.handlers.flatMap((handler) =>
      handlerBindings(controller.metatype, handler),
    ),
  );
  const entries = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
    bindings.includes(entry.binding),
  );
  const executionIds = new Map(
    entries.map((entry) => [
      entry.catalogue_operation_id,
      executionOperationId(entry.binding),
    ]),
  );
  const owner = testSigner('test-owner-release-gate');
  const policyBytes = JSON.stringify(
    testPolicy([
      {
        signer: owner,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
    ]),
  );
  const policyDigest = sha256Digest(policyBytes);
  const artifact = sha256Digest('release-gate-test-artifact');
  const targetKey = deploymentTargetKey(TEST_TARGET);
  const scope = {
    kind: 'SCHOOL' as const,
    tenant_id: tenantId,
    leaf_school_id: leafSchoolId,
  };
  const catalogueIds = new Set([
    ...TEST_CATALOGUE_IDS,
    ...executionIds.values(),
  ]);
  const boot: ReleaseAuthorityBootSource = {
    policy_bytes: policyBytes,
    anchor_digest: policyDigest,
    observation: testObservation({ catalogue_ids: catalogueIds }),
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: catalogueIds },
    target: TEST_TARGET,
    artifact_manifest_digest: artifact,
    execution: buildExecutionRegistry(
      RELEASE_CATALOGUE_ENTRIES,
      discovered,
      targetKey,
    ),
  };
  /** One signed school profile: every mounted route except `omitted`. */
  function profile(omitted: readonly string[]): SelectableManifest {
    const listed = entries.filter((entry) => !omitted.includes(entry.binding));
    const ids = listed.map((entry) => executionOperationId(entry.binding));
    return selectionRow(
      testProfileBody(artifact, {
        cohort: TEST_SELECTION_COHORT,
        scope,
        surface_channel: { surface: 'PORTAL', channel: 'web-production' },
        enabled_operations: ids,
        dependencies: Object.fromEntries(
          listed.map((entry) => [
            executionOperationId(entry.binding),
            entry.dependencies.flatMap((id) => executionIds.get(id) ?? []),
          ]),
        ),
        credential_channels: Object.fromEntries(
          ids.map((id) => [id, ['BFF_SESSION']]),
        ),
        stream_bounds: Object.fromEntries(
          ids.map((id) => [id, { max_bytes: 65536, chunk_bytes: 1024 }]),
        ),
      }),
      'STAGED',
      policyDigest,
      owner,
    );
  }
  let manifests = [profile([])];
  const store = {
    snapshot: (target_key: string) =>
      Promise.resolve({
        target_key,
        generation: 0n,
        manifests,
        now: new Date('2026-06-02T00:00:00.000Z'),
      }),
    generation: () => Promise.resolve(0n),
    cohortAssignments: () => Promise.resolve([selectionAssignment(scope)]),
  };
  return {
    /** The literal bindings the mounted controllers serve. */
    bindings,
    omit(...omitted: string[]) {
      manifests = [profile(omitted)];
    },
    providers: [
      { provide: ReleaseAuthorityStore, useValue: store },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      ReleaseAuthorityFenceInterceptor,
    ],
  };
}
export type SignedReleaseGate = ReturnType<typeof signedReleaseGate>;
