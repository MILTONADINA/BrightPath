/** INV-AUTHZ-160: real installed-policy verification composed with gate decisions. */
import {
  BOOT_POLICY_V2_SCHEMA,
  CONTROL_PLANE_V2_ROUTES,
} from './boot-policy-v2.helper';
import {
  BOOT_POLICY_V3_SCHEMA,
  CONTROL_PLANE_V3_OPERATIONS,
} from './boot-policy-v3.helper';
import * as controlAdapter from './control-plane-execution.helper';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  decideAdmission,
  type GateDecisionDeps,
} from './release-authority-decision.helper';
import type { ResolvedExecution } from './release-authority-execution-boundary.helper';
import { deploymentTargetKey } from './release-authority.types';
import { assertScheduledAdmission } from './scheduled-control-plane-admission.helper';
import { SCHEDULED_CONTROL_PLANE_JOBS } from './scheduled-control-plane.catalogue';
import { controlPlaneHttpAuthority } from './testing/control-plane-http.fixtures';

function authorityFor(version: 'v1' | 'v2' | 'v3') {
  const authority = controlPlaneHttpAuthority();
  const original = verifyInstalledBootPolicy(
    authority.boot.policy_bytes,
    authority.boot.anchor_digest,
    authority.boot.observation,
  );
  if (!original.ok) throw new Error(original.findings.join(','));
  const policy =
    version === 'v1'
      ? authority.v1
      : {
          ...original.policy,
          ...(version === 'v3'
            ? {
                schema: BOOT_POLICY_V3_SCHEMA,
                control_plane_operations: [...CONTROL_PLANE_V3_OPERATIONS],
              }
            : {}),
        };
  const ids = new Set([
    ...authority.boot.catalogue!.ids,
    ...SCHEDULED_CONTROL_PLANE_JOBS.map((job) => `backend:GET ${job.path}`),
  ]);
  authority.boot.policy_bytes = JSON.stringify(policy);
  authority.boot.anchor_digest = sha256Digest(authority.boot.policy_bytes);
  authority.boot.observation = {
    ...authority.boot.observation!,
    catalogue_ids: ids,
  };
  authority.boot.catalogue = { ...authority.boot.catalogue!, ids };
  const verified = verifyInstalledBootPolicy(
    authority.boot.policy_bytes,
    authority.boot.anchor_digest,
    authority.boot.observation,
  );
  expect(verified).toMatchObject({
    ok: true,
    policy: { schema: policy.schema },
  });
  const deps: GateDecisionDeps = {
    boot: authority.boot,
    store: authority.store,
    deny: (reason) => {
      throw new Error(reason);
    },
  };
  return { ...authority, deps };
}

function executionFor(
  authority: ReturnType<typeof authorityFor>,
  operation: string,
): ResolvedExecution {
  const definition = [...authority.boot.execution!.definitions.values()].find(
    (entry) => entry.operation_id === operation,
  );
  if (!definition)
    throw new Error(`Missing installed definition: ${operation}`);
  return {
    definition,
    identity: {
      scope: {
        kind: 'CONTROL_PLANE',
        target_key: deploymentTargetKey(authority.boot.target!),
      },
      surface_channel: { surface: 'PORTAL', channel: 'web-production' },
      authentication: 'USER',
      checks: 'PERMITTED',
    },
    channel: 'BFF_SESSION',
  };
}

afterEach(() => jest.restoreAllMocks());

it.each(CONTROL_PLANE_V2_ROUTES)(
  '%s %s: verified v3 preserves v2 human admission and v1 refusal (%s)',
  async (method, path) => {
    const operation = `backend:${method} ${path}`;
    for (const version of ['v2', 'v3'] as const) {
      const authority = authorityFor(version);
      const expected = {
        operation_id: operation,
        target_key: deploymentTargetKey(authority.boot.target!),
        generation: 0n,
      };
      await expect(
        decideAdmission(authority.deps, operation, false, null),
      ).resolves.toMatchObject({ ...expected, manifest_digest: null });
      const selected = await decideAdmission(
        authority.deps,
        operation,
        false,
        executionFor(authority, operation),
      );
      expect(selected).toMatchObject(expected);
      expect(selected.manifest_digest).toBe(
        (await authority.store.snapshot()).manifests[0].manifest_digest,
      );
    }
    const v1 = authorityFor('v1');
    await expect(
      decideAdmission(v1.deps, operation, false, null),
    ).rejects.toThrow('NOT_ENABLED');
    await expect(
      decideAdmission(v1.deps, operation, false, executionFor(v1, operation)),
    ).rejects.toThrow('NOT_ENABLED');
  },
);

it.each(['v2', 'v3'] as const)(
  '%s still requires the trusted signed profile to list the human operation',
  async (version) => {
    const authority = authorityFor(version);
    const operation = 'backend:POST /api/v1/platform/tenants/provision';
    authority.setEnabled([]);
    await expect(
      decideAdmission(authority.deps, operation, false, null),
    ).rejects.toThrow('NOT_ENABLED');
    await expect(
      decideAdmission(
        authority.deps,
        operation,
        false,
        executionFor(authority, operation),
      ),
    ).rejects.toThrow('NOT_ENABLED');
  },
);

it.each(['v2', 'v3'] as const)(
  '%s refuses a mapped control operation absent from the real verified list',
  async (version) => {
    const authority = authorityFor(version);
    // Inject adapter drift, NOT a verifier verdict: the real anchored policy's
    // closed list cannot authorize a newly mapped operation by schema alone.
    jest
      .spyOn(controlAdapter, 'controlPlaneOperation')
      .mockReturnValue('control-plane:not-approved');
    await expect(
      decideAdmission(
        authority.deps,
        'backend:POST /api/v1/platform/tenants/provision',
        false,
        null,
      ),
    ).rejects.toThrow('NOT_ENABLED');
  },
);

it.each(['v1', 'v2', 'v3'] as const)(
  '%s keeps all ten scheduler operations on their separate machine path',
  (version) => {
    const authority = authorityFor(version);
    expect(SCHEDULED_CONTROL_PLANE_JOBS).toHaveLength(10);
    for (const job of SCHEDULED_CONTROL_PLANE_JOBS) {
      expect(
        controlAdapter.controlPlaneOperation(`backend:GET ${job.path}`),
      ).toBeNull();
      if (version === 'v3') {
        expect(assertScheduledAdmission(authority.boot, job)).toBe(
          deploymentTargetKey(authority.boot.target!),
        );
      } else {
        expect(() => assertScheduledAdmission(authority.boot, job)).toThrow(
          expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
        );
      }
    }
  },
);

it('retains v2 as its own verified schema', () => {
  const authority = authorityFor('v2');
  expect(
    verifyInstalledBootPolicy(
      authority.boot.policy_bytes,
      authority.boot.anchor_digest,
      authority.boot.observation,
    ),
  ).toMatchObject({ ok: true, policy: { schema: BOOT_POLICY_V2_SCHEMA } });
});
