/** ADR-007 Amendment 7 draft: cohort route and bound operator invitation step-up. */
import {
  BOOT_POLICY_V3_SCHEMA,
  CONTROL_PLANE_V3_OPERATIONS,
  CONTROL_PLANE_V3_PREREQUISITE_BINDINGS,
  verifyBootPolicyV3,
} from './boot-policy-v3.helper';
import {
  hasDuplicateJsonKeys,
  isPlainObject,
  sha256Digest,
} from './release-authority-canonical.helper';
import type {
  BootObservation,
  BootPolicyVerdict,
} from './boot-policy-verifier.helper';
export const BOOT_POLICY_V4_SCHEMA = 'brightpath.release-boot-policy.v4';
export const COHORT_CHANGE_OPERATION =
  'control-plane:release-authority.change-cohort';
export const COHORT_CHANGE_ROUTE_ID =
  'backend:POST /api/v1/release-authority/cohorts/changes';
export const CONTROL_PLANE_V4_OPERATIONS = [
  ...CONTROL_PLANE_V3_OPERATIONS,
  COHORT_CHANGE_OPERATION,
];
export const CONTROL_PLANE_V4_PREREQUISITE_BINDINGS = {
  ...CONTROL_PLANE_V3_PREREQUISITE_BINDINGS,
  [COHORT_CHANGE_OPERATION]: ['PLATFORM_RELEASE_CONTROL', 'LIVE_RELEASE_OWNER'],
  'identity.platform_administrator.invitation_issue': [
    'PLATFORM_ROLE_GRANT',
    'FIRST_SCHOOL_AND_PROVISION_GRANT',
  ],
} as const;

export function verifyBootPolicyV4(
  bytes: string | null,
  anchor: string | null,
  observed: BootObservation | null,
): BootPolicyVerdict {
  const refuse = (finding: string): BootPolicyVerdict => ({
    ok: false,
    findings: [finding],
  });
  if (bytes === null || anchor === null || observed === null)
    return refuse('BOOT_POLICY_NOT_INSTALLED');
  if (sha256Digest(bytes) !== anchor)
    return refuse('BOOT_POLICY_ANCHOR_MISMATCH');
  if (hasDuplicateJsonKeys(bytes)) return refuse('BOOT_POLICY_DUPLICATE_KEY');
  let value: unknown;
  try {
    value = JSON.parse(bytes);
  } catch {
    return refuse('BOOT_POLICY_UNPARSEABLE');
  }
  if (!isPlainObject(value) || value.schema !== BOOT_POLICY_V4_SCHEMA)
    return refuse('SCHEMA_UNKNOWN');
  const operations = value.control_plane_operations;
  if (
    !Array.isArray(operations) ||
    operations.length !== CONTROL_PLANE_V4_OPERATIONS.length ||
    operations.some((op, i) => op !== CONTROL_PLANE_V4_OPERATIONS[i])
  )
    return refuse('CONTROL_PLANE_LIST_NOT_EXACT');
  const projected = JSON.stringify({
    ...value,
    schema: BOOT_POLICY_V3_SCHEMA,
    control_plane_operations: [...CONTROL_PLANE_V3_OPERATIONS],
  });
  const verdict = verifyBootPolicyV3(
    projected,
    sha256Digest(projected),
    observed,
  );
  if (!verdict.ok) return verdict;
  if (!observed.catalogue_ids.has(COHORT_CHANGE_ROUTE_ID))
    return refuse(`CONTROL_PLANE_NOT_CATALOGUED:${COHORT_CHANGE_ROUTE_ID}`);
  return {
    ok: true,
    policy: {
      ...verdict.policy,
      schema: BOOT_POLICY_V4_SCHEMA,
      control_plane_operations: [...CONTROL_PLANE_V4_OPERATIONS],
    },
    policy_digest: anchor,
  };
}
