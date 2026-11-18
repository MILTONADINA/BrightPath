/**
 * Feature 80 supply-chain gate rules (FR-011, FR-012, FR-021, US-80.3).
 * Pure: callers pass the scanner evidence, the exception register and `now`.
 *
 * - A scanner whose real target is missing, that errored, or that scanned a
 *   zero population FAILS; silence is never success.
 * - Findings at or above the approved threshold fail unless a live exception
 *   with an owner, compensating evidence and a future expiry covers them.
 * - An expired exception is itself a failure (it expires to a failing state).
 * - Security overrides shared by two manifests must pin the same range.
 */

export const SEVERITIES = ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'] as const;
export type Severity = (typeof SEVERITIES)[number];

export interface ScannerFinding {
  id: string;
  severity: Severity;
}

/** ScannerEvidence (Key Entities). */
export interface ScannerEvidence {
  scanner: string;
  target_present: boolean;
  exit_status: 'OK' | 'ERROR';
  population_count: number;
  findings: ScannerFinding[];
  threshold: Severity;
}

/** SecurityException (Key Entities): expiry mandatory, owner mandatory. */
export interface SecurityExceptionEntry {
  finding_id: string;
  owner: string;
  compensation: string;
  expires_at: Date | null;
}

export type GateVerdict =
  | { pass: true; population: number }
  | { pass: false; rule: GateRule; detail: string };

export type GateRule =
  | 'TARGET_MISSING'
  | 'SCANNER_ERROR'
  | 'ZERO_POPULATION'
  | 'FINDING_ABOVE_THRESHOLD'
  | 'EXCEPTION_EXPIRED'
  | 'EXCEPTION_INVALID'
  | 'OVERRIDE_MISMATCH';

const rank = (s: Severity) => SEVERITIES.indexOf(s);

/** An exception counts only with an owner, compensation and a future expiry. */
export function exceptionProblem(
  e: SecurityExceptionEntry,
  now: Date,
): 'EXCEPTION_INVALID' | 'EXCEPTION_EXPIRED' | null {
  if (!e.owner.trim() || !e.compensation.trim() || !e.expires_at)
    return 'EXCEPTION_INVALID';
  if (e.expires_at.getTime() <= now.getTime()) return 'EXCEPTION_EXPIRED';
  return null;
}

/** Every exception in the register is evaluated, used or not: expired ones fail. */
export function evaluateExceptionRegister(
  exceptions: readonly SecurityExceptionEntry[],
  now: Date,
): GateVerdict {
  for (const e of exceptions) {
    const problem = exceptionProblem(e, now);
    if (problem) return { pass: false, rule: problem, detail: e.finding_id };
  }
  return { pass: true, population: exceptions.length };
}

export function evaluateScannerEvidence(
  ev: ScannerEvidence,
  exceptions: readonly SecurityExceptionEntry[],
  now: Date,
): GateVerdict {
  if (!ev.target_present)
    return { pass: false, rule: 'TARGET_MISSING', detail: ev.scanner };
  if (ev.exit_status !== 'OK')
    return { pass: false, rule: 'SCANNER_ERROR', detail: ev.scanner };
  if (!Number.isInteger(ev.population_count) || ev.population_count <= 0)
    return { pass: false, rule: 'ZERO_POPULATION', detail: ev.scanner };
  const register = evaluateExceptionRegister(exceptions, now);
  if (!register.pass) return register;
  const covered = new Set(exceptions.map((e) => e.finding_id));
  const blocking = ev.findings.find(
    (f) => rank(f.severity) >= rank(ev.threshold) && !covered.has(f.id),
  );
  if (blocking)
    return {
      pass: false,
      rule: 'FINDING_ABOVE_THRESHOLD',
      detail: `${ev.scanner}:${blocking.id}`,
    };
  return { pass: true, population: ev.population_count };
}

/** The supply-chain gate passes only when every scanner passes; none is a failure. */
export function evaluateSupplyChainGate(
  evidence: readonly ScannerEvidence[],
  exceptions: readonly SecurityExceptionEntry[],
  now: Date,
): GateVerdict {
  if (evidence.length === 0)
    return { pass: false, rule: 'ZERO_POPULATION', detail: 'no scanners' };
  let population = 0;
  for (const ev of evidence) {
    const v = evaluateScannerEvidence(ev, exceptions, now);
    if (!v.pass) return v;
    population += v.population;
  }
  return { pass: true, population };
}

/**
 * FR-021 (INV-STRUCT-005/007): a security override pinned in more than one
 * manifest must pin the same specifier in each.
 */
export function compareOverrides(
  manifests: Readonly<Record<string, Readonly<Record<string, string>>>>,
): GateVerdict {
  const seen = new Map<string, { manifest: string; spec: string }>();
  let population = 0;
  for (const [manifest, overrides] of Object.entries(manifests)) {
    for (const [pkg, spec] of Object.entries(overrides)) {
      population += 1;
      const prior = seen.get(pkg);
      if (prior && prior.spec !== spec)
        return {
          pass: false,
          rule: 'OVERRIDE_MISMATCH',
          detail: `${pkg}: ${prior.manifest}=${prior.spec} ${manifest}=${spec}`,
        };
      seen.set(pkg, { manifest, spec });
    }
  }
  if (population === 0)
    return { pass: false, rule: 'ZERO_POPULATION', detail: 'no overrides' };
  return { pass: true, population };
}
