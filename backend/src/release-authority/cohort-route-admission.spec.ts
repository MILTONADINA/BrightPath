import {
  BOOT_POLICY_V2_SCHEMA,
  CONTROL_PLANE_V2_OPERATIONS,
} from './boot-policy-v2.helper';
import {
  BOOT_POLICY_V3_SCHEMA,
  CONTROL_PLANE_V3_OPERATIONS,
} from './boot-policy-v3.helper';
import {
  BOOT_POLICY_V4_SCHEMA,
  CONTROL_PLANE_V4_OPERATIONS,
  COHORT_CHANGE_OPERATION,
  COHORT_CHANGE_ROUTE_ID,
} from './boot-policy-v4.helper';
import { installedBootRuntimePins } from './installed-boot-runtime-pins.helper';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import {
  scheduledBoot,
  scheduledPolicy,
  scheduledObservation,
} from './testing/scheduled-admission.spec-helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { decideAdmission } from './release-authority-decision.helper';
import { controlPlaneOperation } from './control-plane-execution.helper';
import * as runtime from './release-control-runtime-admission.helper';
it.each([
  [BOOT_POLICY_V2_SCHEMA, CONTROL_PLANE_V2_OPERATIONS, false],
  [BOOT_POLICY_V3_SCHEMA, CONTROL_PLANE_V3_OPERATIONS, false],
  [BOOT_POLICY_V4_SCHEMA, CONTROL_PLANE_V4_OPERATIONS, true],
] as const)(
  'gate admits change-cohort under %s iff the installed list includes it',
  async (schema, operations, admitted) => {
    const policy = {
      ...scheduledPolicy(),
      schema,
      control_plane_operations: [...operations],
    };
    const bytes = JSON.stringify(policy);
    const observation = scheduledObservation();
    const ids = new Set([...observation.catalogue_ids, COHORT_CHANGE_ROUTE_ID]);
    const boot = {
      ...scheduledBoot(),
      policy_bytes: bytes,
      anchor_digest: sha256Digest(bytes),
      observation: { ...observation, catalogue_ids: ids },
      catalogue: { digest: sha256Digest('catalogue'), ids },
    };
    expect(
      verifyInstalledBootPolicy(bytes, sha256Digest(bytes), boot.observation)
        .ok,
    ).toBe(true);
    expect(controlPlaneOperation(COHORT_CHANGE_ROUTE_ID)).toBe(
      COHORT_CHANGE_OPERATION,
    );
    expect(installedBootRuntimePins(policy)).toEqual(policy.runtime);
    const snapshot = jest.fn(() =>
      Promise.resolve({
        target_key: 'unused',
        generation: 0n,
        manifests: [],
        now: new Date(),
      }),
    );
    const mock = jest
      .spyOn(runtime, 'releaseControlRuntimeRefusal')
      .mockReturnValue(null);
    try {
      const call = decideAdmission(
        {
          boot,
          control_plane_installed: true,
          store: {
            snapshot,
            generation: () => Promise.resolve(0n),
            cohortAssignments: () => Promise.resolve([]),
          },
          deny: (reason) => {
            throw new Error(reason);
          },
        },
        COHORT_CHANGE_ROUTE_ID,
        false,
        null,
      );
      if (admitted)
        await expect(call).resolves.toMatchObject({
          control_operation: COHORT_CHANGE_OPERATION,
        });
      else {
        await expect(call).rejects.toThrow('NOT_ENABLED');
        expect(snapshot).not.toHaveBeenCalled();
      }
    } finally {
      mock.mockRestore();
    }
  },
);
