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
import { RunAnchoredPattern, charClass } from './run-anchored-pattern.helper';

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

// ------------------------------------------------ source masking (FR-009)

export interface DiagnosticsFrame {
  filename?: string;
  function?: string;
  lineno?: number;
  colno?: number;
}

export interface DiagnosticsEventIn {
  event_id?: string;
  level?: string;
  release?: string;
  environment?: string;
  message?: string;
  exception?: {
    values?: Array<{
      type?: string;
      value?: string;
      stacktrace?: { frames?: DiagnosticsFrame[] };
    }>;
  };
  tags?: Record<string, unknown>;
  [extra: string]: unknown;
}

export interface DiagnosticsEventOut {
  event_id?: string;
  level?: string;
  release?: string;
  environment?: string;
  message?: string;
  exception?: {
    values: Array<{
      type?: string;
      value?: string;
      stacktrace?: { frames: DiagnosticsFrame[] };
    }>;
  };
  tags?: { correlation_id?: string };
}

const SECRET_PATTERNS: ReadonlyArray<RegExp> = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]*/g,
  /\b(?:password|passwd|secret|token|api[_-]?key|authorization)\s*[:=]\s*\S+/gi,
  // Linear-time replace (SEC-F18 sibling, CWE-1333).
  new RunAnchoredPattern(
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    charClass(/[A-Za-z0-9._%+-]/),
  ),
  /\b\d{13,19}\b/g,
];
const MAX_TEXT = 200;

/** Masks credential, email and card-like shapes and bounds length. */
export function maskDiagnosticsText(
  text: string | undefined,
): string | undefined {
  if (text === undefined) return undefined;
  let out = text;
  for (const re of SECRET_PATTERNS) out = out.replace(re, '[masked]');
  return out.length > MAX_TEXT ? `${out.slice(0, MAX_TEXT)}...` : out;
}

/**
 * FR-009: build the outgoing event from an ALLOWLIST of fields. Request
 * bodies, headers, cookies, breadcrumbs, attachments/screenshots, user,
 * contexts, extras, device/fingerprint data, vars and source maps are never
 * copied, so anything a library adds by default is absent rather than masked
 * after the fact. Free-text is masked and bounded; only a pseudonymous
 * correlation id and the release id survive as identifiers.
 */
export function maskDiagnosticsEvent(
  event: DiagnosticsEventIn,
): DiagnosticsEventOut {
  const out: DiagnosticsEventOut = {};
  if (event.event_id) out.event_id = event.event_id;
  if (event.level) out.level = event.level;
  if (event.release) out.release = event.release;
  if (event.environment) out.environment = event.environment;
  if (event.message !== undefined)
    out.message = maskDiagnosticsText(event.message);
  const values = event.exception?.values;
  if (values) {
    out.exception = {
      values: values.map((v) => ({
        type: v.type,
        value: maskDiagnosticsText(v.value),
        stacktrace: {
          frames: (v.stacktrace?.frames ?? []).map((f) => ({
            filename: f.filename,
            function: f.function,
            lineno: f.lineno,
            colno: f.colno,
          })),
        },
      })),
    };
  }
  const corr = event.tags?.['correlation_id'];
  if (typeof corr === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(corr)) {
    out.tags = { correlation_id: corr };
  }
  return out;
}

// --------------------------------------------- admission evaluation (FR-008)

export interface DiagnosticsAdmissionResult {
  admitted: boolean;
  missing: DiagnosticsAdmissionItem[];
  blockers: string[];
}

/**
 * FR-008: the nine inspection items, an approver, a region, retention and a
 * bounded field allowlist (no free-form or sensitive field names) must all be
 * evidenced before a profile can be admitted. A symbol-upload command or a
 * library default is never evidence.
 */
export function evaluateDiagnosticsAdmission(
  profile: DiagnosticsProfile,
): ExchangeVerdict<DiagnosticsAdmissionResult> {
  const missing = DIAGNOSTICS_ADMISSION_ITEMS.filter(
    (k) => (profile.admission[k] ?? '').trim() === '',
  );
  const blockers: string[] = [];
  if (!profile.approvedBy || profile.approvedBy.trim() === '') {
    blockers.push('approver_missing');
  }
  if (!profile.region) blockers.push('region_missing');
  if (!profile.retentionDays || profile.retentionDays <= 0) {
    blockers.push('retention_missing');
  }
  if (profile.sampling < 0 || profile.sampling > 1) {
    blockers.push('sampling_out_of_range');
  }
  const forbidden = profile.fieldAllowlist.filter((f) =>
    /body|header|cookie|breadcrumb|screenshot|attachment|password|token|message|grade|fingerprint|source_?map/i.test(
      f,
    ),
  );
  if (forbidden.length > 0)
    blockers.push(`forbidden_fields:${forbidden.join(',')}`);
  const result = {
    admitted: missing.length === 0 && blockers.length === 0,
    missing,
    blockers,
  };
  if (!result.admitted) {
    return exchangeDeny(
      ErrorCode.DIAGNOSTICS_NOT_ADMITTED,
      'The diagnostics profile does not satisfy the admission checklist.',
    );
  }
  return exchangeAllow(result);
}

/** Same evaluation but always returns the itemised result for the operator UI. */
export function describeDiagnosticsAdmission(
  profile: DiagnosticsProfile,
): DiagnosticsAdmissionResult {
  const v = evaluateDiagnosticsAdmission(profile);
  if (v.allowed) return v.value;
  const missing = DIAGNOSTICS_ADMISSION_ITEMS.filter(
    (k) => (profile.admission[k] ?? '').trim() === '',
  );
  const blockers: string[] = [];
  if (!profile.approvedBy) blockers.push('approver_missing');
  if (!profile.region) blockers.push('region_missing');
  if (!profile.retentionDays || profile.retentionDays <= 0) {
    blockers.push('retention_missing');
  }
  if (profile.sampling < 0 || profile.sampling > 1) {
    blockers.push('sampling_out_of_range');
  }
  return { admitted: false, missing, blockers };
}
