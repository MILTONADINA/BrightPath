/**
 * ADR-007 Amendment 4 points 6–8: validation of the separate v2 contract.
 * This is not an installer or a route exemption. The production loader
 * dispatches v2 only with its measured module closure, independently
 * verified root receipt, protected inputs and atomic baseline installation
 * before it can supply runtime authority.
 */
import {
  closedShapeFindings,
  isDigest,
  isPlainObject,
  hasDuplicateJsonKeys,
  sha256Digest,
} from './release-authority-canonical.helper';
import {
  verifyBootPolicy,
  type BootObservation,
  type BootPolicyVerdict,
} from './boot-policy-verifier.helper';
import {
  RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS,
  type BootPolicy,
} from './release-authority.types';

export const BOOT_POLICY_V2_SCHEMA = 'brightpath.release-boot-policy.v2';

/** Exact invoked routes, not prefixes or controller-wide permission. */
export const CONTROL_PLANE_V2_ROUTES = [
  [
    'POST',
    '/api/v1/release-authority/manifests/admit-artifact',
    'release-authority.admit-artifact',
  ],
  [
    'POST',
    '/api/v1/release-authority/manifests/admit-profile',
    'release-authority.admit-profile',
  ],
  [
    'POST',
    '/api/v1/release-authority/manifests/transitions',
    'release-authority.transition',
  ],
  [
    'POST',
    '/api/v1/release-authority/manifests/recover',
    'release-authority.recover',
  ],
  [
    'GET',
    '/api/v1/release-authority/intents/:intentId',
    'release-authority.lookup',
  ],
  ['POST', '/api/v1/platform/tenants/provision', 'platform.tenant.provision'],
] as const;

export const CONTROL_PLANE_PREREQUISITE_ROUTES = [
  ['POST', '/api/v1/auth/web-session/elevate'],
  ['POST', '/api/v1/auth/web-session/mfa/challenge'],
  ['POST', '/api/v1/auth/web-session/mfa/verify'],
] as const;

export const CONTROL_PLANE_V2_OPERATIONS: readonly string[] = [
  'backend:GET /api/v1/health',
  'backend:GET /api/v1/health/detailed',
  ...CONTROL_PLANE_V2_ROUTES.map(
    ([, , operation]) => `control-plane:${operation}`,
  ),
  ...CONTROL_PLANE_PREREQUISITE_ROUTES.map(
    ([method, path]) => `control-plane-prerequisite:${method} ${path}`,
  ),
];

/** PREREQ-004: purpose and extra authority are literal, not client-selected. */
export const CONTROL_PLANE_PREREQUISITE_BINDINGS = {
  'control-plane:release-authority.admit-artifact': [
    'PLATFORM_RELEASE_CONTROL',
    'LIVE_RELEASE_OWNER',
  ],
  'control-plane:release-authority.admit-profile': [
    'PLATFORM_RELEASE_CONTROL',
    'LIVE_RELEASE_OWNER',
  ],
  'control-plane:release-authority.transition': [
    'PLATFORM_RELEASE_CONTROL',
    'LIVE_RELEASE_OWNER',
  ],
  'control-plane:release-authority.recover': [
    'PLATFORM_RELEASE_CONTROL',
    'LIVE_RELEASE_OWNER',
  ],
  'control-plane:release-authority.lookup': [
    'PLATFORM_RELEASE_CONTROL',
    'LIVE_RELEASE_OWNER',
  ],
  'control-plane:platform.tenant.provision': [
    'PLATFORM_TENANT_LIFECYCLE',
    'FIRST_SCHOOL_AND_PROVISION_GRANT',
  ],
} as const;

export interface BootRuntimePins {
  profile_contract_digest: string;
  bootstrap_baseline_digest: string;
  bootstrap_contract_digest: string;
}

export function bootRuntimePins(policy: BootPolicy): BootRuntimePins | null {
  const runtime: unknown = policy.runtime;
  if (
    (policy.schema !== BOOT_POLICY_V2_SCHEMA &&
      policy.schema !== 'brightpath.release-boot-policy.v3') ||
    !isPlainObject(runtime) ||
    closedShapeFindings(
      runtime,
      [
        'profile_contract_digest',
        'bootstrap_baseline_digest',
        'bootstrap_contract_digest',
      ],
      'runtime',
    ).length > 0 ||
    !isDigest(runtime.profile_contract_digest) ||
    !isDigest(runtime.bootstrap_baseline_digest) ||
    !isDigest(runtime.bootstrap_contract_digest)
  )
    return null;
  return {
    profile_contract_digest: runtime.profile_contract_digest,
    bootstrap_baseline_digest: runtime.bootstrap_baseline_digest,
    bootstrap_contract_digest: runtime.bootstrap_contract_digest,
  };
}

/**
 * V1 stays closed. V2 pins its runtime inputs and operation list separately.
 * After anchoring the ORIGINAL v2 bytes, validate its common key/clock/TCB
 * fields against the unchanged v1 sub-contract. Never return that projection
 * as an installed policy: the result and digest refer to the original v2.
 */
export function verifyBootPolicyV2(
  bytes: string | null,
  anchor: string | null,
  observed: BootObservation | null,
): BootPolicyVerdict {
  const refuse = (...findings: string[]): BootPolicyVerdict => ({
    ok: false,
    findings,
  });
  if (bytes === null || anchor === null || observed === null)
    return refuse('BOOT_POLICY_NOT_INSTALLED');
  if (!isDigest(anchor) || sha256Digest(bytes) !== anchor)
    return refuse('BOOT_POLICY_ANCHOR_MISMATCH');
  if (hasDuplicateJsonKeys(bytes)) return refuse('BOOT_POLICY_DUPLICATE_KEY');
  let parsed: unknown;
  try {
    parsed = JSON.parse(bytes);
  } catch {
    return refuse('BOOT_POLICY_UNPARSEABLE');
  }
  if (!isPlainObject(parsed) || parsed.schema !== BOOT_POLICY_V2_SCHEMA)
    return refuse('SCHEMA_UNKNOWN');
  const { runtime, ...shared } = parsed;
  const operations = parsed.control_plane_operations;
  if (
    !Array.isArray(operations) ||
    operations.length !== CONTROL_PLANE_V2_OPERATIONS.length ||
    operations.some((op, i) => op !== CONTROL_PLANE_V2_OPERATIONS[i])
  )
    return refuse('CONTROL_PLANE_LIST_NOT_EXACT');
  // Preserve unknown shared keys for v1's closed-shape rejection.
  const commonBytes = JSON.stringify({
    ...shared,
    schema: 'brightpath.release-boot-policy.v1',
    control_plane_operations: [...RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS],
  });
  const common = verifyBootPolicy(
    commonBytes,
    sha256Digest(commonBytes),
    observed,
  );
  if (!common.ok) return common;
  const policy: BootPolicy = {
    ...common.policy,
    schema: BOOT_POLICY_V2_SCHEMA,
    control_plane_operations: [...CONTROL_PLANE_V2_OPERATIONS],
    runtime,
  };
  if (!bootRuntimePins(policy)) return refuse('BOOT_RUNTIME_PINS_INVALID');
  if (policy.deployment_targets.length !== 1)
    return refuse('BOOT_TARGET_NOT_EXACT');
  const routes = [
    ...CONTROL_PLANE_V2_ROUTES,
    ...CONTROL_PLANE_PREREQUISITE_ROUTES,
  ];
  for (const [method, path] of routes)
    if (!observed.catalogue_ids.has(`backend:${method} ${path}`))
      return refuse(`CONTROL_PLANE_NOT_CATALOGUED:backend:${method} ${path}`);
  return { ok: true, policy, policy_digest: anchor };
}
