/**
 * ADR-007 Amendment 4 point 10 (INV-AUTHZ-152): tenant provisioning beyond the
 * first school is admitted only by more than the boot baseline. In a
 * release-restricted runtime that is the single ENABLED, cohort-free
 * PUBLICATION signed profile, other than the boot-installed baseline, listing
 * the operation; with a request, the gate's own admission of that request must
 * select that profile. An explicit development or test runtime gates no route.
 * Every other state answers false, which leaves point 7's first-school
 * condition in force. The manifests here are really signed and go through the
 * same trust, selection and execution checks the gate uses.
 */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { sha256Digest } from './release-authority-canonical.helper';
import * as bootPolicyV2 from './boot-policy-v2.helper';
import {
  decideAdmission,
  profileOpensOperation,
} from './release-authority-decision.helper';
import {
  resolveExecutionBoundary,
  type ExecutionBoundaryDefinition,
  type ExecutionBoundaryRegistry,
} from './release-authority-execution-boundary.helper';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { trustedSelectable } from './release-authority-trust.helper';
import {
  deploymentTargetKey,
  type ProfileManifestBody,
  type SelectableManifest,
} from './release-authority.types';
import { BUILD_CATALOGUE_PATH } from './production-boot-probe.helper';
import { readBuildCatalogue } from './build-artifact-identity.helper';
import {
  TENANT_PROVISION_OPERATION,
  admittedBeyondBaseline,
} from './signed-profile-opens.helper';
import {
  selectionAssignment,
  selectionProfileBody,
  selectionRow,
  TEST_SELECTION_COHORT,
} from './testing/receipted-selection.fixtures';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testPublicationScope,
  testSigner,
} from './testing/release-authority.fixtures';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (input: object) => mockValidatedBff.has(input),
}));
const mockValidatedBff = new WeakSet<object>();

const OP = TENANT_PROVISION_OPERATION;
const owner = testSigner('owner-point-10');
const stranger = testSigner('not-in-the-boot-policy');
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
      profile_contract_digest: sha256Digest('point10-contract'),
      bootstrap_baseline_digest: sha256Digest('point10-bootstrap-baseline'),
      bootstrap_contract_digest: sha256Digest('point10-bootstrap-contract'),
    },
  },
);
const policyBytes = JSON.stringify(policy);
const POLICY_DIGEST = sha256Digest(policyBytes);
const ARTIFACT = sha256Digest('running-artifact');
const NOW = new Date('2026-06-02T00:00:00Z');
const trust = {
  policy,
  policy_digest: POLICY_DIGEST,
  artifact_manifest_digest: ARTIFACT,
};
const SCHOOL_SCOPE = {
  kind: 'SCHOOL' as const,
  tenant_id: '10000000-0000-4000-8000-00000000000a',
  leaf_school_id: '10000000-0000-4000-8000-00000000000b',
};
const PLAIN_OPERATIONS = selectionProfileBody(ARTIFACT).enabled_operations;

/** A publication-wide profile that lists the provisioning operation. */
function body(
  overrides: Partial<ProfileManifestBody> = {},
): ProfileManifestBody {
  const base = selectionProfileBody(ARTIFACT, {
    scope: testPublicationScope(TEST_TARGET),
    cohort: null,
    dependencies: {},
  });
  return {
    ...base,
    enabled_operations: [...base.enabled_operations, OP],
    credential_channels: { ...base.credential_channels, [OP]: ['BFF_SESSION'] },
    ...overrides,
  };
}

function row(
  state: SelectableManifest['state'],
  overrides: Partial<ProfileManifestBody> = {},
  signer = owner,
): SelectableManifest {
  return selectionRow(body(overrides), state, POLICY_DIGEST, signer);
}

class ProvisionController {
  provision() {
    return { ok: true };
  }
  other() {
    return { ok: true };
  }
}
const HANDLER: CallableFunction = ProvisionController.prototype.provision;
const OTHER_HANDLER: CallableFunction = ProvisionController.prototype.other;

/** What an installed resolver answers for a tenant-less platform principal. */
function definition(
  overrides: Partial<ExecutionBoundaryDefinition> = {},
): ExecutionBoundaryDefinition {
  return {
    operation_id: OP,
    kind: 'HTTP',
    scope_kind: 'PUBLICATION',
    authentication: 'USER',
    dependencies: [],
    resolve: () =>
      Promise.resolve({
        scope: testPublicationScope(TEST_TARGET),
        surface_channel: body().surface_channel,
        authentication: 'USER',
        checks: 'PERMITTED',
      }),
    ...overrides,
  };
}

function registry(
  entry: ExecutionBoundaryDefinition | null,
): ExecutionBoundaryRegistry {
  const definitions = new Map<CallableFunction, ExecutionBoundaryDefinition>();
  if (entry) definitions.set(HANDLER, entry);
  return { definitions } as ExecutionBoundaryRegistry;
}

function boot(
  overrides: Partial<ReleaseAuthorityBootSource> = {},
): ReleaseAuthorityBootSource {
  return {
    policy_bytes: policyBytes,
    anchor_digest: POLICY_DIGEST,
    observation: testObservation({
      catalogue_ids: new Set([
        ...testObservation().catalogue_ids,
        ...[
          ...bootPolicyV2.CONTROL_PLANE_V2_ROUTES,
          ...bootPolicyV2.CONTROL_PLANE_PREREQUISITE_ROUTES,
        ].map(([method, path]) => `backend:${method} ${path}`),
      ]),
    }),
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: new Set([OP]) },
    target: TEST_TARGET,
    artifact_manifest_digest: ARTIFACT,
    execution: registry(definition()),
    ...overrides,
  };
}

function storeOf(
  manifests: SelectableManifest[] | Error,
  generation = 1n,
): ReleaseAuthorityStore {
  const store = Object.create(
    ReleaseAuthorityStore.prototype,
  ) as ReleaseAuthorityStore;
  return Object.assign(store, {
    snapshot: (target_key: string) =>
      manifests instanceof Error
        ? Promise.reject(manifests)
        : Promise.resolve({ target_key, generation: 1n, manifests, now: NOW }),
    generation: () => Promise.resolve(generation),
    cohortAssignments: () => Promise.resolve([]),
  });
}

function platformRequest(validatedBff = true) {
  const request = {
    method: 'POST',
    route: { path: '/api/v1/platform/tenants/provision' },
    headers: {},
    user: { sub: 'operator-1' },
  };
  if (validatedBff) mockValidatedBff.add(request);
  return request;
}

type Manifests = SelectableManifest[] | Error;

/** The step-up issuance question: no provisioning request exists yet. */
const lists = (manifests: Manifests, bootSource = boot()) =>
  profileOpensOperation({ boot: bootSource, store: storeOf(manifests) }, OP);

/** The guard question: the gate's own admission of this request decides. */
const admits = (
  manifests: Manifests,
  bootSource = boot(),
  handler = HANDLER,
  request: object = platformRequest(),
) =>
  profileOpensOperation({ boot: bootSource, store: storeOf(manifests) }, OP, {
    handler,
    request,
  });

describe('Amendment 4 point 10: provisioning beyond the first school', () => {
  afterEach(() => jest.restoreAllMocks());

  it('keys on the id the deployed catalogue and the control-plane route list carry', () => {
    expect(OP).toBe('backend:POST /api/v1/platform/tenants/provision');
    const catalogue = readBuildCatalogue(BUILD_CATALOGUE_PATH);
    if (!catalogue.ok) throw new Error(catalogue.findings.join(','));
    expect(catalogue.catalogue.ids.has(OP)).toBe(true);
    expect(
      bootPolicyV2.CONTROL_PLANE_V2_ROUTES.some(
        ([method, path]) => `backend:${method} ${path}` === OP,
      ),
    ).toBe(true);
  });

  it('the fixture profile is trusted by the gate trust path (the refusals below are not vacuous)', () => {
    expect(trustedSelectable([row('ENABLED')], trust)).toHaveLength(1);
    expect(
      trustedSelectable([row('ENABLED', {}, stranger)], trust),
    ).toHaveLength(0);
    expect(deploymentTargetKey(TEST_TARGET)).toBe(row('ENABLED').target_key);
  });

  describe.each([
    ['at step-up issuance (no request yet)', lists],
    ['at the guard (the gate decides the request)', admits],
  ])('%s', (_name, ask) => {
    it('admits when the ENABLED publication profile lists the operation', async () => {
      await expect(ask([row('ENABLED')])).resolves.toBe(true);
    });

    it('refuses a STAGED profile', async () => {
      await expect(ask([row('STAGED')])).resolves.toBe(false);
    });

    it('refuses a profile that does not list the operation', async () => {
      const without = row('ENABLED', { enabled_operations: PLAIN_OPERATIONS });
      expect(without.enabled_operations).not.toContain(OP);
      await expect(ask([without])).resolves.toBe(false);
    });

    it('refuses an expired profile and one that is not yet effective', async () => {
      const expired = row('ENABLED', {
        effective_from: '2025-01-01T00:00:00.000Z',
        effective_to: '2026-06-01T00:00:00.000Z',
      });
      const future = row('ENABLED', {
        effective_from: '2026-07-01T00:00:00.000Z',
        effective_to: '2027-01-01T00:00:00.000Z',
      });
      await expect(ask([expired])).resolves.toBe(false);
      await expect(ask([future])).resolves.toBe(false);
    });

    it('refuses a profile signed by a key the boot policy does not hold', async () => {
      await expect(ask([row('ENABLED', {}, stranger)])).resolves.toBe(false);
    });

    it('refuses a cohort profile and a school-scoped profile that list the operation', async () => {
      const cohort = row('ENABLED', {
        cohort: { cohort_id: 'pilot', revision: 1 },
      });
      const school = row('ENABLED', { scope: SCHOOL_SCOPE });
      await expect(ask([cohort])).resolves.toBe(false);
      await expect(ask([school])).resolves.toBe(false);
      await expect(ask([cohort, school])).resolves.toBe(false);
    });

    it('refuses two ENABLED publication manifests: a replaced one never keeps the rule lifted', async () => {
      const older = row('ENABLED');
      const newer = row('ENABLED', {
        profile_manifest_id: 'profile-2',
        sequence: 2,
        enabled_operations: PLAIN_OPERATIONS,
      });
      expect(trustedSelectable([older, newer], trust)).toHaveLength(2);
      await expect(ask([older, newer])).resolves.toBe(false);
    });

    it('refuses when the ENABLED publication manifest is the boot-installed baseline', async () => {
      const baseline = row('ENABLED');
      await expect(ask([baseline])).resolves.toBe(true);
      jest.spyOn(bootPolicyV2, 'bootRuntimePins').mockReturnValue({
        profile_contract_digest: sha256Digest('contract'),
        bootstrap_baseline_digest: baseline.manifest_digest,
        bootstrap_contract_digest: sha256Digest('bootstrap-contract'),
      });
      await expect(ask([baseline])).resolves.toBe(false);
    });

    it('fails closed on an unreadable store, an invalid boot policy, an unknown deployment and an uncatalogued operation', async () => {
      const enabled = [row('ENABLED')];
      await expect(ask(new Error('store down'))).resolves.toBe(false);
      await expect(
        ask(enabled, boot({ anchor_digest: sha256Digest('other') })),
      ).resolves.toBe(false);
      await expect(ask(enabled, boot({ target: null }))).resolves.toBe(false);
      await expect(
        ask(enabled, boot({ artifact_manifest_digest: null })),
      ).resolves.toBe(false);
      await expect(ask(enabled, boot({ catalogue: null }))).resolves.toBe(
        false,
      );
      await expect(
        ask(
          enabled,
          boot({
            catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: new Set() },
          }),
        ),
      ).resolves.toBe(false);
    });
  });

  describe('only the gate decision of the real request lifts the rule at the guard', () => {
    const enabled = () => [row('ENABLED')];

    it.each([
      ['a foreign control-plane target', OP, 'foreign-target'],
      [
        'a non-control operation with CONTROL_PLANE execution',
        PLAIN_OPERATIONS[0],
        deploymentTargetKey(TEST_TARGET),
      ],
    ])(
      'refuses BINDING_MISMATCH for %s',
      async (_name, operationId, targetKey) => {
        const entry = definition({
          operation_id: operationId,
          scope_kind: 'CONTROL_PLANE',
          resolve: () =>
            Promise.resolve({
              scope: { kind: 'CONTROL_PLANE', target_key: targetKey },
              surface_channel: body().surface_channel,
              authentication: 'USER',
              checks: 'PERMITTED',
            }),
        });
        const bootSource = boot({
          catalogue: {
            digest: TEST_CATALOGUE_DIGEST,
            ids: new Set([OP, ...PLAIN_OPERATIONS]),
          },
          execution: registry(entry),
        });
        const store = storeOf(enabled());
        const generation = jest.spyOn(store, 'generation');
        const deny = jest.fn((reason: string): never => {
          throw new Error(reason);
        });
        const execution = await resolveExecutionBoundary(
          bootSource.execution,
          HANDLER,
          platformRequest(),
        );

        await expect(
          decideAdmission(
            { boot: bootSource, store, deny },
            operationId,
            false,
            execution,
          ),
        ).rejects.toThrow(new Error('BINDING_MISMATCH'));
        expect(deny).toHaveBeenCalledTimes(1);
        expect(deny).toHaveBeenCalledWith('BINDING_MISMATCH');
        expect(generation).not.toHaveBeenCalled();
      },
    );

    it('refuses a handler the execution registry does not declare', async () => {
      await expect(
        admits(enabled(), boot({ execution: registry(null) })),
      ).resolves.toBe(false);
      await expect(
        admits(enabled(), boot({ execution: undefined })),
      ).resolves.toBe(false);
      await expect(admits(enabled(), boot(), OTHER_HANDLER)).resolves.toBe(
        false,
      );
    });

    it('refuses a handler declared for a different operation', async () => {
      const other = definition({ operation_id: PLAIN_OPERATIONS[0] });
      await expect(
        admits(enabled(), boot({ execution: registry(other) })),
      ).resolves.toBe(false);
    });

    it('refuses a principal whose resolved scope or surface is not the profile one', async () => {
      const school = definition({
        scope_kind: 'SCHOOL',
        resolve: () =>
          Promise.resolve({
            scope: SCHOOL_SCOPE,
            surface_channel: body().surface_channel,
            authentication: 'USER',
            checks: 'PERMITTED',
          }),
      });
      const otherSurface = definition({
        resolve: () =>
          Promise.resolve({
            scope: testPublicationScope(TEST_TARGET),
            surface_channel: {
              ...body().surface_channel,
              channel: 'another-channel',
            },
            authentication: 'USER',
            checks: 'PERMITTED',
          }),
      });
      await expect(
        admits(enabled(), boot({ execution: registry(school) })),
      ).resolves.toBe(false);
      await expect(
        admits(enabled(), boot({ execution: registry(otherSurface) })),
      ).resolves.toBe(false);
    });

    it('refuses a credential channel the profile does not admit and an unauthenticated request', async () => {
      await expect(
        admits(enabled(), boot(), HANDLER, platformRequest(false)),
      ).resolves.toBe(false);
      await expect(
        admits(enabled(), boot(), HANDLER, { method: 'POST', headers: {} }),
      ).resolves.toBe(false);
    });

    it('refuses when the gate admits the request through another manifest (a staged cohort one), not the ENABLED publication profile', async () => {
      const TENANT_SCOPE = {
        kind: 'TENANT' as const,
        tenant_id: SCHOOL_SCOPE.tenant_id,
      };
      const staged = row('STAGED', {
        profile_manifest_id: 'cohort-pilot',
        cohort: TEST_SELECTION_COHORT,
        scope: TENANT_SCOPE,
      });
      const tenant = definition({
        scope_kind: 'TENANT',
        resolve: () =>
          Promise.resolve({
            scope: TENANT_SCOPE,
            surface_channel: body().surface_channel,
            authentication: 'USER',
            checks: 'PERMITTED',
          }),
      });
      const store = Object.assign(storeOf([row('ENABLED'), staged]), {
        cohortAssignments: () =>
          Promise.resolve([selectionAssignment(TENANT_SCOPE)]),
      });
      const deps = { boot: boot({ execution: registry(tenant) }), store };
      const request = platformRequest();
      // Not vacuous: the gate itself admits this request, through the staged manifest.
      const admission = await decideAdmission(
        {
          ...deps,
          deny: (reason) => {
            throw new Error(reason);
          },
        },
        OP,
        false,
        await resolveExecutionBoundary(deps.boot.execution, HANDLER, request),
      );
      expect(admission.manifest_digest).toBe(staged.manifest_digest);
      await expect(
        profileOpensOperation(deps, OP, { handler: HANDLER, request }),
      ).resolves.toBe(false);
    });

    it('refuses when the fence moved between the snapshot and the decision', async () => {
      await expect(
        profileOpensOperation(
          { boot: boot(), store: storeOf(enabled(), 2n) },
          OP,
          { handler: HANDLER, request: platformRequest() },
        ),
      ).resolves.toBe(false);
    });
  });

  describe('through the gate and the injection helper', () => {
    const saved = process.env.NODE_ENV;
    afterEach(() => {
      process.env.NODE_ENV = saved;
    });
    const context = () =>
      new ExecutionContextHost(
        [platformRequest()],
        ProvisionController,
        ProvisionController.prototype.provision,
      );

    it('a release-restricted runtime needs the ENABLED signed profile', async () => {
      process.env.NODE_ENV = 'production';
      const open = new ReleaseAuthorityGate(storeOf([row('ENABLED')]), boot());
      const shut = new ReleaseAuthorityGate(storeOf([row('STAGED')]), boot());
      await expect(open.admitsBeyondBaseline(OP)).resolves.toBe(true);
      await expect(open.admitsBeyondBaseline(OP, context())).resolves.toBe(
        true,
      );
      await expect(shut.admitsBeyondBaseline(OP)).resolves.toBe(false);
      await expect(shut.admitsBeyondBaseline(OP, context())).resolves.toBe(
        false,
      );
    });

    it('only an explicit development or test runtime, where the authority gates no route, answers without a profile', async () => {
      const shut = new ReleaseAuthorityGate(storeOf(new Error('down')), boot());
      for (const mode of ['development', 'test']) {
        process.env.NODE_ENV = mode;
        await expect(shut.admitsBeyondBaseline(OP)).resolves.toBe(true);
      }
      for (const mode of ['production', 'staging', '']) {
        process.env.NODE_ENV = mode;
        await expect(shut.admitsBeyondBaseline(OP)).resolves.toBe(false);
      }
    });

    it('the helper resolves the gate lazily and fails closed without one or on an error', async () => {
      process.env.NODE_ENV = 'production';
      const gate = new ReleaseAuthorityGate(storeOf([row('ENABLED')]), boot());
      await expect(
        admittedBeyondBaseline({ get: () => gate }, OP, context()),
      ).resolves.toBe(true);
      await expect(admittedBeyondBaseline(null, OP)).resolves.toBe(false);
      await expect(admittedBeyondBaseline(undefined, OP)).resolves.toBe(false);
      await expect(
        admittedBeyondBaseline({ get: () => null }, OP),
      ).resolves.toBe(false);
      await expect(
        admittedBeyondBaseline(
          {
            get: () => {
              throw new Error('not registered');
            },
          },
          OP,
        ),
      ).resolves.toBe(false);
    });
  });
});
