import {
  BOOT_POLICY_V4_SCHEMA,
  verifyBootPolicyV4,
} from './boot-policy-v4.helper';
import {
  verifyBootPolicy,
  type BootObservation,
} from './boot-policy-verifier.helper';
import {
  BOOT_POLICY_V2_SCHEMA,
  verifyBootPolicyV2,
} from './boot-policy-v2.helper';
import {
  BOOT_POLICY_V3_SCHEMA,
  verifyBootPolicyV3,
} from './boot-policy-v3.helper';
import {
  hasDuplicateJsonKeys,
  isPlainObject,
  sha256Digest,
} from './release-authority-canonical.helper';

/** Dispatch only after anchoring the original bytes. V1's contract stays unchanged. */
export function verifyInstalledBootPolicy(
  bytes: string | null,
  anchor: string | null,
  observed: BootObservation | null,
) {
  if (
    bytes !== null &&
    anchor !== null &&
    sha256Digest(bytes) === anchor &&
    !hasDuplicateJsonKeys(bytes)
  ) {
    try {
      const value: unknown = JSON.parse(bytes);
      if (isPlainObject(value) && value.schema === BOOT_POLICY_V4_SCHEMA)
        return verifyBootPolicyV4(bytes, anchor, observed);
      if (isPlainObject(value) && value.schema === BOOT_POLICY_V3_SCHEMA)
        return verifyBootPolicyV3(bytes, anchor, observed);
      if (isPlainObject(value) && value.schema === BOOT_POLICY_V2_SCHEMA)
        return verifyBootPolicyV2(bytes, anchor, observed);
    } catch {
      // The unchanged verifier supplies the typed parse refusal.
    }
  }
  return verifyBootPolicy(bytes, anchor, observed);
}
