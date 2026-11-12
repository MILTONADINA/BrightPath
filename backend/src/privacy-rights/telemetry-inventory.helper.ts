/**
 * Feature 83 D2 - telemetry inventories and operational signals (pure).
 *
 * FR-001 / FR-002 / FR-003, US-83.1, US-83.2 (BP-OPS-TELEMETRY-001,
 * BP-ANALYTICS-EVENT-001, BP-CRASH-EVENT-001).
 *
 * No I/O, no clock (callers pass `now`), no provider call. Inventories are
 * declared in the code-reviewed release manifest (telemetry-release-manifest.ts),
 * never through an HTTP route: removing a provider key is the kill switch
 * (LB-26). An approval for one inventory kind is never borrowed by another.
 */

export const TELEMETRY_KINDS = [
  'OPERATIONAL',
  'ANALYTICS',
  'CRASH',
  'REPLAY',
] as const;
export type TelemetryKind = (typeof TELEMETRY_KINDS)[number];

export type TelemetryInventoryStatus = 'DRAFT' | 'APPROVED' | 'REVOKED';

export interface TelemetryInventory {
  readonly kind: TelemetryKind;
  readonly version: number;
  readonly status: TelemetryInventoryStatus;
  /** Approval receipt reference; an APPROVED row without one is not approved. */
  readonly approvalReceiptRef: string | null;
  readonly purpose: string;
  readonly lawfulBasis: string | null;
  /** Fields the inventory admits; everything else is dropped at the source. */
  readonly approvedFields: readonly string[];
  /** Versioned retention-policy row; counsel sets the period (LB-08). */
  readonly retentionPolicyRef: string | null;
  readonly provider: string | null;
  readonly residency: string | null;
  /** Environment key NAME whose removal is the kill switch (never a secret). */
  readonly killSwitchKey: string;
  readonly owner: string | null;
}

export type TelemetryAdmission =
  | { readonly admitted: true; readonly inventory: TelemetryInventory }
  | {
      readonly admitted: false;
      readonly code:
        'TELEMETRY.INVENTORY.MISSING' | 'TELEMETRY.INVENTORY.KILLED';
      /** The kind whose own inventory is missing; cited in the denial. */
      readonly missingKind: TelemetryKind;
    };

/**
 * US-83.2: an inventory admits only its own kind. An approved OPERATIONAL
 * inventory never admits ANALYTICS, CRASH or REPLAY.
 * `presentKeys` is the set of provider key NAMES configured in the runtime.
 */
export function telemetryAdmitted(
  kind: TelemetryKind,
  inventories: readonly TelemetryInventory[],
  presentKeys: ReadonlySet<string>,
): TelemetryAdmission {
  const own = inventories.filter(
    (i) =>
      i.kind === kind &&
      i.status === 'APPROVED' &&
      typeof i.approvalReceiptRef === 'string' &&
      i.approvalReceiptRef.length > 0,
  );
  if (own.length === 0) {
    return {
      admitted: false,
      code: 'TELEMETRY.INVENTORY.MISSING',
      missingKind: kind,
    };
  }
  const latest = own.reduce((a, b) => (b.version > a.version ? b : a));
  if (!presentKeys.has(latest.killSwitchKey)) {
    return {
      admitted: false,
      code: 'TELEMETRY.INVENTORY.KILLED',
      missingKind: kind,
    };
  }
  return { admitted: true, inventory: latest };
}

// ------------------------------------------------------------ signal inventory

export interface SignalLabel {
  readonly name: string;
  /** The closed, enumerated value set. An empty set means unbounded. */
  readonly values: readonly string[];
}

export interface SignalDefinition {
  readonly name: string;
  readonly journey: string;
  readonly purpose: string;
  readonly source: string;
  readonly fields: readonly string[];
  readonly derivations: string;
  readonly unit: string;
  readonly labels: readonly SignalLabel[];
  readonly sampling: string;
  readonly correlation: 'TENANT_AND_OPERATION_LOG_FIELDS';
  readonly redaction: string;
  readonly access: string;
  readonly retentionPolicyRef: string | null;
  readonly residency: string | null;
  readonly provider: string | null;
  readonly threshold: string | null;
  readonly owner: string | null;
  readonly runbook: string | null;
  /** Longest silence before the signal itself counts as missing. */
  readonly missingAfterSeconds: number | null;
}

/** FR-001 fields every inventory entry must state. */
const REQUIRED_SIGNAL_FIELDS: readonly (keyof SignalDefinition)[] = [
  'purpose',
  'source',
  'derivations',
  'unit',
  'sampling',
  'redaction',
  'access',
  'retentionPolicyRef',
  'residency',
  'provider',
  'threshold',
  'owner',
  'runbook',
  'missingAfterSeconds',
];

/** FR-002 / LB-26: identifier-shaped label names are never metric labels. */
const ID_LABEL_PATTERN =
  /(^|_)(id|ids|uuid|guid|email|phone|name|user|student|learner|tenant|token|ip)($|_)/i;

export function isIdentifierLabel(name: string): boolean {
  return ID_LABEL_PATTERN.test(name);
}

export type SignalDefect =
  | { readonly kind: 'FIELD_MISSING'; readonly field: string }
  | { readonly kind: 'LABEL_UNBOUNDED'; readonly label: string }
  | { readonly kind: 'LABEL_IS_IDENTIFIER'; readonly label: string };

/** FR-001 / FR-002: a definition is a release dependency only when defect-free. */
export function validateSignalDefinition(
  def: SignalDefinition,
): SignalDefect[] {
  const defects: SignalDefect[] = [];
  for (const field of REQUIRED_SIGNAL_FIELDS) {
    const v = def[field];
    if (v === null || v === undefined || v === '') {
      defects.push({ kind: 'FIELD_MISSING', field });
    }
  }
  if (def.fields.length === 0) {
    defects.push({ kind: 'FIELD_MISSING', field: 'fields' });
  }
  for (const label of def.labels) {
    if (isIdentifierLabel(label.name)) {
      defects.push({ kind: 'LABEL_IS_IDENTIFIER', label: label.name });
    }
    if (label.values.length === 0) {
      defects.push({ kind: 'LABEL_UNBOUNDED', label: label.name });
    }
  }
  return defects;
}

// --------------------------------------------------------------- redaction

const SECRET_PATTERNS: readonly RegExp[] = [
  /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g, // JWT
  /\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\b(sk|pk|rk)_(live|test)_[A-Za-z0-9]{8,}/g,
  /\b(password|passwd|secret|api[_-]?key|token|otp|recovery[_-]?code)\s*[:=]\s*\S+/gi,
];
const PII_PATTERNS: readonly RegExp[] = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, // email
  /\+?\d[\d\s().-]{7,}\d/g, // phone-like
  /\b\d{1,3}(\.\d{1,3}){3}\b/g, // IPv4
];

/** Masks secrets and personal data inside free text. Pure and idempotent. */
export function scrubText(text: string): string {
  let out = text;
  for (const p of SECRET_PATTERNS) out = out.replace(p, '[REDACTED_SECRET]');
  for (const p of PII_PATTERNS) out = out.replace(p, '[REDACTED_PII]');
  return out;
}

export interface SignalEmission {
  readonly signal: string;
  readonly unit: string;
  readonly outcome: 'SUCCESS' | 'FAILURE';
  readonly value: number;
  readonly labels: Readonly<Record<string, string>>;
  readonly fields: Readonly<Record<string, unknown>>;
}

export type EmissionVerdict =
  | { readonly ok: true; readonly emission: SignalEmission }
  | {
      readonly ok: false;
      readonly code:
        | 'TELEMETRY.SIGNAL.UNKNOWN'
        | 'TELEMETRY.SIGNAL.UNIT_MISMATCH'
        | 'TELEMETRY.LABEL.UNBOUNDED'
        | 'TELEMETRY.LABEL.IDENTIFIER';
      readonly detail: string;
    };

/**
 * FR-002 / FR-003: admit an emission only for its declared definition. Labels
 * outside the declared enumerated values are refused (not truncated); fields
 * outside the definition are dropped; string fields are scrubbed.
 */
export function admitEmission(
  emission: SignalEmission,
  definitions: readonly SignalDefinition[],
): EmissionVerdict {
  const def = definitions.find((d) => d.name === emission.signal);
  if (!def) {
    return { ok: false, code: 'TELEMETRY.SIGNAL.UNKNOWN', detail: 'signal' };
  }
  if (def.unit !== emission.unit) {
    return {
      ok: false,
      code: 'TELEMETRY.SIGNAL.UNIT_MISMATCH',
      detail: 'unit',
    };
  }
  for (const [name, value] of Object.entries(emission.labels)) {
    if (isIdentifierLabel(name)) {
      return { ok: false, code: 'TELEMETRY.LABEL.IDENTIFIER', detail: name };
    }
    const declared = def.labels.find((l) => l.name === name);
    if (!declared || !declared.values.includes(value)) {
      return { ok: false, code: 'TELEMETRY.LABEL.UNBOUNDED', detail: name };
    }
  }
  const fields: Record<string, unknown> = {};
  for (const name of def.fields) {
    if (!(name in emission.fields)) continue;
    const v = emission.fields[name];
    fields[name] = typeof v === 'string' ? scrubText(v) : v;
  }
  return { ok: true, emission: { ...emission, fields } };
}

// ------------------------------------------------------ missing-signal / SLO

export type SignalHealth =
  | { readonly state: 'REPORTING'; readonly lastSeenAt: Date }
  | {
      readonly state: 'MISSING';
      readonly owner: string | null;
      readonly runbook: string | null;
      readonly lastSeenAt: Date | null;
    };

/**
 * FR-003: a silent signal is itself an alert carrying owner and runbook. A
 * definition without `missingAfterSeconds` is treated as missing (fail closed).
 */
export function evaluateSignalHealth(
  def: SignalDefinition,
  lastSeenAt: Date | null,
  now: Date,
): SignalHealth {
  const limit = def.missingAfterSeconds;
  if (
    lastSeenAt === null ||
    limit === null ||
    now.getTime() - lastSeenAt.getTime() > limit * 1000
  ) {
    return {
      state: 'MISSING',
      owner: def.owner,
      runbook: def.runbook,
      lastSeenAt,
    };
  }
  return { state: 'REPORTING', lastSeenAt };
}

export type SloVerdict =
  | { readonly state: 'MET' | 'BREACHED'; readonly ratio: number }
  | {
      readonly state: 'UNKNOWN';
      readonly reason: 'NO_MEASUREMENTS' | 'SIGNAL_MISSING';
    };

/**
 * FR-003 / US-83.1: missing measurements never become a healthy SLO.
 * `target` is the policy-supplied success ratio in [0, 1].
 */
export function evaluateSlo(
  health: SignalHealth,
  successes: number,
  total: number,
  target: number,
): SloVerdict {
  if (health.state === 'MISSING') {
    return { state: 'UNKNOWN', reason: 'SIGNAL_MISSING' };
  }
  if (total <= 0) return { state: 'UNKNOWN', reason: 'NO_MEASUREMENTS' };
  const ratio = successes / total;
  return { state: ratio >= target ? 'MET' : 'BREACHED', ratio };
}
