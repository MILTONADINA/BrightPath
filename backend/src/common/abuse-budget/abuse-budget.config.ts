/**
 * Feature 55 FR-008 - versioned abuse-budget configuration.
 *
 * THESE NUMBERS ARE PROVISIONAL. They are not approved limits and MUST NOT be
 * cited as such: approval needs the LB-33 (latency/volume) and LB-34 (school
 * behind one NAT, staging calibration) measurement artifact, recorded in
 * `calibration`. Until then `approved` is false and `isApprovedBudgetConfig`
 * refuses to call them approved. A change to any number is a new `version`.
 *
 * The legacy THROTTLE_SHORT/MEDIUM/LONG environment constants are a separate,
 * older per-request throttle and are not this configuration.
 */

export type BudgetDimension =
  'origin' | 'principal' | 'tenant' | 'origin_target' | 'target';

export type BudgetOperationClass =
  'public' | 'auth' | 'export' | 'search' | 'provider' | 'control_plane';

export interface BudgetOperationConfig {
  readonly operationClass: BudgetOperationClass;
  /** True when the operation sends mail/SMS or calls a provider. */
  readonly amplifying: boolean;
  /** True when the request carries a credential (login, MFA, reset submit). */
  readonly credentialBearing: boolean;
  readonly windowSeconds: number;
  readonly limits: Readonly<Partial<Record<BudgetDimension, number>>>;
}

export interface BudgetCalibrationArtifact {
  readonly lb33Receipt: string;
  readonly lb34Receipt: string;
  readonly measuredAt: string;
}

export interface AbuseBudgetConfig {
  readonly version: string;
  readonly approved: boolean;
  readonly calibration: BudgetCalibrationArtifact | null;
  /** Conservative per-origin cap used when the durable store is unavailable. */
  readonly degradedOriginCapPerWindow: number;
  readonly operations: Readonly<Record<string, BudgetOperationConfig>>;
}

/** Injection token so tests can bind a small configuration. */
export const ABUSE_BUDGET_CONFIG_TOKEN = Symbol('ABUSE_BUDGET_CONFIG');

export const ABUSE_BUDGET_CONFIG: AbuseBudgetConfig = Object.freeze({
  version: '2026-11-12.provisional.2',
  approved: false,
  calibration: null,
  degradedOriginCapPerWindow: 20,
  operations: Object.freeze<Record<string, BudgetOperationConfig>>({
    // Origin limits are sized for a school or carrier NAT (many users behind
    // one address); the per-target bound is what stops amplification.
    'auth.recovery.request': {
      operationClass: 'auth',
      amplifying: true,
      credentialBearing: false,
      windowSeconds: 900,
      limits: { origin: 2000, origin_target: 5, target: 3 },
    },
    'auth.login': {
      operationClass: 'auth',
      amplifying: false,
      credentialBearing: true,
      windowSeconds: 900,
      // origin_target bounds one address repeatedly naming one login
      // identifier (FR-007); it never touches other addresses or identifiers.
      limits: { origin: 5000, principal: 100, origin_target: 10 },
    },
    'provider.callback': {
      operationClass: 'provider',
      amplifying: false,
      credentialBearing: false,
      windowSeconds: 60,
      limits: { origin: 600 },
    },
    'integrations.provider-test': {
      operationClass: 'provider',
      amplifying: true,
      credentialBearing: false,
      windowSeconds: 3600,
      limits: { principal: 20, tenant: 60, target: 5 },
    },
    // Search is authenticated: metered per principal and tenant, never per
    // shared origin, so a whole school behind one NAT keeps searching.
    'search.query': {
      operationClass: 'search',
      amplifying: false,
      credentialBearing: false,
      windowSeconds: 60,
      limits: { principal: 120, tenant: 3000 },
    },
    'ops.evidence.read': {
      operationClass: 'control_plane',
      amplifying: false,
      credentialBearing: false,
      windowSeconds: 60,
      limits: { principal: 60 },
    },
    'ops.signals.read': {
      operationClass: 'control_plane',
      amplifying: false,
      credentialBearing: false,
      windowSeconds: 60,
      limits: { principal: 60 },
    },
  }),
});

/** FR-008: only a calibrated, explicitly approved version is "approved". */
export function isApprovedBudgetConfig(config: AbuseBudgetConfig): boolean {
  return (
    config.approved === true &&
    config.calibration !== null &&
    Boolean(config.calibration.lb33Receipt) &&
    Boolean(config.calibration.lb34Receipt) &&
    !config.version.includes('provisional')
  );
}

/** Label for logs/UI: never presents a provisional number as approved. */
export function budgetConfigStatus(
  config: AbuseBudgetConfig,
): 'approved' | 'provisional' {
  return isApprovedBudgetConfig(config) ? 'approved' : 'provisional';
}
