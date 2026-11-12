import { isAuthHookConfigured } from '../auth/auth-hook-secret.guard';

/**
 * Which tenant security controls the BACKEND actually enforces.
 *
 * Every field of tenant_security_settings used to be persisted by
 * POST /security/settings and echoed back by GET, so a school's compliance
 * screen presented all of them as active while the backend read none of them.
 * An operator could switch on mandatory MFA and a 3-attempt lockout and be
 * protected by neither. Rather than let a UI keep inferring enforcement from
 * "the value saved", the API now states it explicitly.
 *
 * This is a property of the CODE, not of a tenant's row, so it is a constant.
 * When a control becomes enforced, flip it here in the same change.
 */
export interface SecurityEnforcementView {
  /** MfaPolicyGuard 403s a caller with no verified factor. */
  require_mfa: boolean;
  /**
   * True only when the attested login-attempt ingest is switched on
   * (AUTH_HOOK_SECRET set). Without it nothing records a FAILED sign-in, so
   * checkAndLockAccount can never fire and no account would ever lock —
   * reporting true in that state would be the same lie this file exists to
   * end. The thresholds themselves always come from the tenant's settings.
   */
  lockout: boolean;
  /**
   * Password rules cannot be applied per-tenant: passwords are set directly
   * against Supabase Auth, which holds ONE project-wide policy, and never pass
   * through this API. Configure the minimum length and character requirements
   * in the Supabase project's auth settings instead.
   */
  password_policy: boolean;
  /** No component reads tenant_security_settings.ip_whitelist. */
  ip_whitelist: boolean;
  /**
   * Session policy: session_timeout_minutes plus the five fields saved by
   * PATCH /auth/session-settings (idle_timeout_minutes, absolute_timeout_hours,
   * max_concurrent_sessions, require_2fa_after_days, remember_me_days). All six
   * are persisted and echoed back; NONE has an enforcement read. Access-token
   * lifetime is governed by Supabase Auth, not by these values.
   */
  session_policy: boolean;
  /** Human-readable caveats for anything partially enforced. */
  notes: string[];
  /**
   * Feature 80 US-80.3 / US-80.4: supply-chain and key-version posture of the
   * RUNNING artifact. Each control is true only with current passing,
   * populated evidence bound to this artifact; the pure default is all false.
   */
  supply_chain?: SupplyChainPostureView;
}

/** Controls the supply-chain posture block reports, in note order. */
export const SUPPLY_CHAIN_CONTROLS = [
  'supply_chain_scans',
  'build_provenance',
  'sbom',
  'security_headers',
  'key_versioning',
] as const;
export type SupplyChainControl = (typeof SUPPLY_CHAIN_CONTROLS)[number];

export type SupplyChainPostureFlags = Record<SupplyChainControl, boolean>;

export interface SupplyChainPostureView extends SupplyChainPostureFlags {
  /** One static note per control, in SUPPLY_CHAIN_CONTROLS order; no secrets, digests or ids. */
  notes: string[];
}

const POSTURE_NOTES: Record<SupplyChainControl, [string, string]> = {
  supply_chain_scans: [
    'Security scans passed with a non-empty scanned population for the running artifact.',
    'No current passing, populated scan evidence exists for the running artifact.',
  ],
  build_provenance: [
    'Build provenance for the running artifact is recorded and passing.',
    'No current passing provenance evidence exists for the running artifact.',
  ],
  sbom: [
    'A software bill of materials for the running artifact is recorded and passing.',
    'No current passing SBOM evidence exists for the running artifact.',
  ],
  security_headers: [
    'HTTP security-header checks passed for the running artifact.',
    'No current passing security-header evidence exists for the running artifact.',
  ],
  key_versioning: [
    'Every key purpose has exactly one active key version.',
    'Key versioning is not proven: some key purpose lacks exactly one active version.',
  ],
};

/** Pure: notes are a function of the booleans only. */
export function supplyChainPostureView(
  flags: SupplyChainPostureFlags,
): SupplyChainPostureView {
  return {
    ...flags,
    notes: SUPPLY_CHAIN_CONTROLS.map((c) => POSTURE_NOTES[c][flags[c] ? 0 : 1]),
  };
}

/** Deny by default: nothing is reported as enforced without evidence. */
export const NO_SUPPLY_CHAIN_EVIDENCE: SupplyChainPostureFlags = Object.freeze({
  supply_chain_scans: false,
  build_provenance: false,
  sbom: false,
  security_headers: false,
  key_versioning: false,
});

/**
 * Enforcement is a property of the CODE and of the deployment's configuration,
 * so it is computed rather than hardcoded — a control that depends on an unset
 * env var must report false, not "true in principle".
 */
export function buildEnforcement(): SecurityEnforcementView {
  const lockout = isAuthHookConfigured();
  return {
    require_mfa: true,
    lockout,
    password_policy: false,
    ip_whitelist: false,
    session_policy: false,
    notes: [
      lockout
        ? 'Account lockout applies to failed sign-ins reported by the identity ' +
          'provider. A locked account is refused API access immediately and ' +
          'auto-unlocks after the configured duration.'
        : 'Account lockout is NOT active: the identity provider is not yet ' +
          'reporting failed sign-ins to this deployment, so the configured ' +
          'attempt limit has no effect.',
      'Password minimum length and special-character rules are enforced by ' +
        'Supabase Auth project-wide, not per school.',
      'IP allow-listing is stored but not yet enforced.',
      'Session timeout and concurrency limits are stored but not yet enforced; ' +
        'access-token lifetime is governed by Supabase Auth. Signed-in devices ' +
        'ARE now tracked and can be revoked individually.',
    ],
    supply_chain: supplyChainPostureView(NO_SUPPLY_CHAIN_EVIDENCE),
  };
}
