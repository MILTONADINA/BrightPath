/**
 * Feature 14 persistence-contract gate: finding shape and ratchet baseline
 * (US-14.1; INV-TENANCY-029 reserved for the gate).
 *
 * Pure: no I/O. scripts/check-domain-persistence-contract.mjs reads the files
 * and the baseline, then asks these functions for the verdict. Every finding
 * carries the row it enforces and a NAMED reason, so a reviewer never has to
 * guess why something was rejected.
 */

export type ContractRule = 'FR-001' | 'FR-006' | 'FR-008' | 'FR-014';

export interface ContractFinding {
  rule: ContractRule;
  /** `table`, `table.column` or `table.unique(a,b)`; never a row identifier or payload. */
  subject: string;
  /** Named, stable reason code. */
  reason: string;
  /** Human detail; not part of the fingerprint. */
  detail?: string;
}

export interface ContractBaseline {
  version: 1;
  /** False until the integrator seeds it with --write-baseline on the real tree. */
  seeded: boolean;
  /** Sorted fingerprints of recorded debt. */
  entries: string[];
}

export function fingerprint(finding: ContractFinding): string {
  return `${finding.rule}|${finding.subject}|${finding.reason}`;
}

export function sortFindings(
  findings: readonly ContractFinding[],
): ContractFinding[] {
  return [...findings].sort((a, b) =>
    fingerprint(a) < fingerprint(b)
      ? -1
      : fingerprint(a) > fingerprint(b)
        ? 1
        : 0,
  );
}

export interface BaselineComparison {
  /** Findings not recorded as debt: these fail the gate. */
  added: ContractFinding[];
  /** Recorded debt that no longer occurs: the entry must be deleted (shrink-only). */
  stale: string[];
  /** Recorded debt that still occurs. */
  carried: ContractFinding[];
  ok: boolean;
}

/**
 * Shrink-only ratchet: a new finding fails, and a fixed finding whose entry is
 * left behind also fails, so the baseline can only get smaller and a fixed
 * site can never pay for a new one.
 */
export function compareWithBaseline(
  findings: readonly ContractFinding[],
  baseline: ContractBaseline,
): BaselineComparison {
  const recorded = new Set(baseline.entries);
  const current = new Set(findings.map(fingerprint));
  const added: ContractFinding[] = [];
  const carried: ContractFinding[] = [];
  for (const finding of sortFindings(findings)) {
    (recorded.has(fingerprint(finding)) ? carried : added).push(finding);
  }
  const stale = [...recorded].filter((entry) => !current.has(entry)).sort();
  return {
    added,
    stale,
    carried,
    ok: baseline.seeded && added.length === 0 && stale.length === 0,
  };
}

export type BaselineWriteDecision =
  | { allowed: true; baseline: ContractBaseline }
  | { allowed: false; reason: 'BASELINE_WOULD_GROW'; added: string[] };

/**
 * --write-baseline: the first seeding records every current finding; after
 * that the baseline may only shrink (a new finding is fixed, never recorded).
 */
export function nextBaseline(
  findings: readonly ContractFinding[],
  previous: ContractBaseline,
): BaselineWriteDecision {
  const entries = [...new Set(findings.map(fingerprint))].sort();
  if (previous.seeded) {
    const recorded = new Set(previous.entries);
    const added = entries.filter((entry) => !recorded.has(entry));
    if (added.length > 0) {
      return { allowed: false, reason: 'BASELINE_WOULD_GROW', added };
    }
  }
  return { allowed: true, baseline: { version: 1, seeded: true, entries } };
}

export function parseBaseline(raw: unknown): ContractBaseline {
  const value = raw as Partial<ContractBaseline> | null;
  if (
    !value ||
    value.version !== 1 ||
    typeof value.seeded !== 'boolean' ||
    !Array.isArray(value.entries) ||
    value.entries.some((entry) => typeof entry !== 'string')
  ) {
    throw new Error('domain-persistence-contract baseline is malformed');
  }
  return { version: 1, seeded: value.seeded, entries: [...value.entries] };
}
