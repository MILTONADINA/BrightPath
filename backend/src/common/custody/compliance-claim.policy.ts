/**
 * Feature 26 FR-021 (BP-LEGAL-001).
 *
 * Generic law names, guessed deadlines, advertised provider regions and
 * wildcards do not prove compliance or residency. A residency claim follows
 * the deployment/provider migration receipt, never the data_region column.
 * Sample leave/tax/age/notice constants are refused without an effective
 * employer/country/contract rule. Protected and proxy fields are stripped
 * from intake and reviewer packets without field-specific authority.
 */

export interface ResidencyEvidence {
  /** Region the deployment + provider migration receipt proves. */
  migratedRegion: string | null;
  receiptId: string | null;
}

/** The only region a residency claim may state; null means "no claim". */
export function claimableResidency(
  configuredDataRegion: string | null,
  evidence: ResidencyEvidence,
): string | null {
  if (!evidence.receiptId || !evidence.migratedRegion) return null;
  // A data_region change without a matching migration receipt changes nothing.
  if (configuredDataRegion !== evidence.migratedRegion) return null;
  return evidence.migratedRegion;
}

export type RuleConstantKind =
  'LEAVE' | 'TAX' | 'AGE' | 'NOTICE' | 'BREACH_DEADLINE';

export interface EffectiveRule {
  kind: RuleConstantKind;
  scope: { country: string; employer?: string; contract?: string };
  value: number;
  effectiveFrom: Date;
  effectiveUntil: Date | null;
  approvedBy: string;
}

/**
 * Return the value of an effective, approved rule for the scope, or null.
 * There is deliberately no fallback/sample value parameter.
 */
export function effectiveRuleValue(
  rules: readonly EffectiveRule[],
  kind: RuleConstantKind,
  scope: { country: string; employer?: string; contract?: string },
  at: Date,
): number | null {
  const t = at.getTime();
  const hit = rules.filter(
    (r) =>
      r.kind === kind &&
      r.approvedBy.trim() !== '' &&
      r.scope.country === scope.country &&
      (r.scope.employer === undefined || r.scope.employer === scope.employer) &&
      (r.scope.contract === undefined || r.scope.contract === scope.contract) &&
      r.effectiveFrom.getTime() <= t &&
      (r.effectiveUntil === null || r.effectiveUntil.getTime() > t),
  );
  if (hit.length !== 1) return null; // none, or ambiguous
  return hit[0].value;
}

/** Wildcard or generic evidence never proves a claim. */
export function isSpecificEvidence(value: string): boolean {
  const v = value.trim();
  return (
    v !== '' && !v.includes('*') && !/^(gdpr|popia|ndpr|dpa|any|all)$/i.test(v)
  );
}

/**
 * Remove protected or proxy fields from an intake/reviewer packet unless the
 * caller holds field-specific authority for that field.
 */
export function stripProtectedFields<T extends Record<string, unknown>>(
  packet: T,
  protectedFields: readonly string[],
  authorizedFields: ReadonlySet<string>,
): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(packet)) {
    if (protectedFields.includes(k) && !authorizedFields.has(k)) continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}
