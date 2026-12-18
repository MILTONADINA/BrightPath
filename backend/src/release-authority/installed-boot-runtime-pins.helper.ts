import { bootRuntimePins, type BootRuntimePins } from './boot-policy-v2.helper';
import { BOOT_POLICY_V3_SCHEMA } from './boot-policy-v3.helper';
import { BOOT_POLICY_V4_SCHEMA } from './boot-policy-v4.helper';
import type { BootPolicy } from './release-authority.types';
/** V4 inherits runtime pins without broadening the unchanged v2/v3 helper. */
export function installedBootRuntimePins(
  policy: BootPolicy,
): BootRuntimePins | null {
  return bootRuntimePins(
    policy.schema === BOOT_POLICY_V4_SCHEMA
      ? { ...policy, schema: BOOT_POLICY_V3_SCHEMA }
      : policy,
  );
}
