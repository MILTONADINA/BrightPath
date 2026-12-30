import {
  canonicalJson,
  isIdentifier,
  isPlainObject,
  isStringArray,
} from './release-authority-canonical.helper';
import type {
  ProfileAdmissionContract,
  ProfileManifestBody,
} from './release-authority.types';

export const PROFILE_POLICY_SHAPES = {
  credential_channels: ['BFF_SESSION', 'BEARER'],
  policy_limits: 'reviewed-exact-nonnegative-safe-integers',
} as const;

/** AC-006: unknown/missing channels never become implicit authentication. */
function validChannels(value: unknown): boolean {
  return (
    isStringArray(value) &&
    value.length > 0 &&
    new Set(value).size === value.length &&
    value.every((channel) =>
      PROFILE_POLICY_SHAPES.credential_channels.some(
        (known) => known === channel,
      ),
    )
  );
}

function validLimits(value: unknown): value is Record<string, number> {
  return (
    isPlainObject(value) &&
    Object.entries(value).every(
      ([key, limit]) =>
        isIdentifier(key) && Number.isSafeInteger(limit) && Number(limit) >= 0,
    )
  );
}

/** Also used by stored-profile verification; malformed signed bytes deny. */
export function profilePolicyDeclarationFindings(
  body: Record<string, unknown>,
): string[] {
  const f: string[] = [];
  if (
    !isPlainObject(body.credential_channels) ||
    Object.values(body.credential_channels).some((v) => !validChannels(v))
  )
    f.push('CREDENTIAL_CHANNELS_INVALID');
  if (!validLimits(body.policy_limits)) f.push('POLICY_LIMITS_INVALID');
  return f;
}

/**
 * ADR-007 section 4 does not prescribe numeric limits or a channel matrix.
 * Strict reading: no defaults, no N/A inferred from a surface, no guessed
 * direction for measured values. Limits must equal independent reviewed
 * values (including the exact key set); channels may only narrow the reviewed
 * operation allowlist. The contract is bound to artifact/catalogue/scope by
 * profileEvidenceFindings. Admission alone does not enforce runtime quotas.
 */
export function profilePolicyFindings(
  body: ProfileManifestBody,
  contract: ProfileAdmissionContract | undefined,
): string[] {
  if (!contract) return ['PROFILE_ADMISSION_CONTRACT_MISSING'];
  const f: string[] = [];
  if (
    !isPlainObject(contract.credential_channels) ||
    !validLimits(contract.policy_limits)
  )
    return ['PROFILE_POLICY_CONTRACT_INVALID'];
  for (const op of body.enabled_operations) {
    const channels = body.credential_channels[op];
    const allowed = contract.credential_channels[op];
    if (!Object.hasOwn(body.credential_channels, op))
      f.push(`CREDENTIAL_CHANNELS_MISSING:${op}`);
    else if (
      !Object.hasOwn(contract.credential_channels, op) ||
      !validChannels(allowed) ||
      channels.some((channel) => !allowed.includes(channel))
    )
      f.push(`CREDENTIAL_CHANNEL_NOT_ADMITTED:${op}`);
  }
  for (const op of Object.keys(body.credential_channels)) {
    if (!body.enabled_operations.includes(op))
      f.push(`CREDENTIAL_CHANNEL_OPERATION_NOT_ENABLED:${op}`);
  }
  if (
    canonicalJson(body.policy_limits) !== canonicalJson(contract.policy_limits)
  )
    f.push('POLICY_LIMITS_MISMATCH');
  return f;
}
