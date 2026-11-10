/**
 * BPB-PROVIDER-DATA-EXCHANGE D2 - diagnostics admission, source masking and
 * kill switch (FR-007..FR-010). Pure: no I/O, no clock, no Nest.
 */
import { ErrorCode } from './errors/error-codes';
import {
  ExchangeVerdict,
  exchangeAllow,
  exchangeDeny,
} from './graph-provider-data-exchange-policy-helper';

export const DIAGNOSTICS_ADMISSION_ITEMS = [
  'payload_inspected',
  'symbol_source_map_path',
  'breadcrumbs_reviewed',
  'screenshots_attachments_off',
  'device_account_identifiers',
  'environment_separation',
  'provider_staff_access',
  'residency_retention_deletion',
  'kill_switch',
] as const;
export type DiagnosticsAdmissionItem =
  (typeof DIAGNOSTICS_ADMISSION_ITEMS)[number];

/** Per-environment decision (the DiagnosticsProfile entity). Disabled by default. */
export interface DiagnosticsProfile {
  environment: string;
  provider: string;
  enabled: boolean;
  killSwitch: boolean;
  fieldAllowlist: readonly string[];
  sampling: number;
  region: string | null;
  retentionDays: number | null;
  approvedBy: string | null;
  /** Admission checklist item -> retained evidence reference. */
  admission: Partial<Record<DiagnosticsAdmissionItem, string>>;
}

export const DISABLED_DIAGNOSTICS_PROFILE = (
  environment: string,
): DiagnosticsProfile => ({
  environment,
  provider: 'none',
  enabled: false,
  killSwitch: false,
  fieldAllowlist: [],
  sampling: 0,
  region: null,
  retentionDays: null,
  approvedBy: null,
  admission: {},
});

export type DiagnosticsTransmitDecision =
  | { transmit: true; sampling: number }
  | {
      transmit: false;
      reason:
        | 'no_profile'
        | 'profile_disabled'
        | 'kill_switch'
        | 'environment_mismatch'
        | 'not_approved'
        | 'admission_incomplete';
    };

/**
 * FR-007: diagnostics transmit only under an approved, enabled profile for
 * THIS environment. A DSN (or library default) is never authority. FR-010:
 * the kill switch wins over everything and is read at call time.
 */
export function decideDiagnosticsTransmission(
  profile: DiagnosticsProfile | null,
  environment: string,
): DiagnosticsTransmitDecision {
  if (!profile) return { transmit: false, reason: 'no_profile' };
  if (profile.killSwitch) return { transmit: false, reason: 'kill_switch' };
  if (profile.environment !== environment) {
    return { transmit: false, reason: 'environment_mismatch' };
  }
  if (!profile.enabled) return { transmit: false, reason: 'profile_disabled' };
  if (!profile.approvedBy || profile.approvedBy.trim() === '') {
    return { transmit: false, reason: 'not_approved' };
  }
  const missing = DIAGNOSTICS_ADMISSION_ITEMS.some(
    (k) => (profile.admission[k] ?? '').trim() === '',
  );
  if (missing) return { transmit: false, reason: 'admission_incomplete' };
  return { transmit: true, sampling: profile.sampling };
}

/** FR-007: separate from operational telemetry and product analytics. */
export type TelemetryChannel =
  'crash_diagnostics' | 'operational_telemetry' | 'product_analytics';

export function channelEnabled(
  channel: TelemetryChannel,
  flags: Readonly<Record<TelemetryChannel, boolean>>,
): boolean {
  return flags[channel] === true;
}

export type { ExchangeVerdict };
export { exchangeAllow, exchangeDeny, ErrorCode };

/**
 * FR-010: runtime gate evaluated on EVERY event. The profile and the kill
 * switch are read through callbacks at send time, so engaging the switch (a
 * stored flag, not an env var baked into the artifact) stops transmission
 * without a redeploy. A throwing reader fails closed (no transmission).
 */
export class DiagnosticsGate {
  constructor(
    private readonly environment: string,
    private readonly readProfile: () => DiagnosticsProfile | null,
    private readonly readKillSwitch: () => boolean = () => false,
  ) {}

  decide(): DiagnosticsTransmitDecision {
    try {
      if (this.readKillSwitch()) {
        return { transmit: false, reason: 'kill_switch' };
      }
      return decideDiagnosticsTransmission(
        this.readProfile(),
        this.environment,
      );
    } catch {
      return { transmit: false, reason: 'no_profile' };
    }
  }

  /** Returns the event to send, or null when nothing may be transmitted. */
  filter<T>(event: T): T | null {
    return this.decide().transmit ? event : null;
  }
}
