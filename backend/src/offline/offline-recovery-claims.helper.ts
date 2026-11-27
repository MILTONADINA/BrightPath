import {
  evaluateSupportClaim,
  runtimeAdmittedTuples,
  tupleClaimRefusal,
  type OfflineRecoveryAdmissionTuple,
  type OfflineRecoveryClaimRefusal,
  type OfflineRecoveryOperation,
  type OfflineRecoveryPolicyInput,
  type OfflineRecoverySupportClaim,
} from '../common/graph-offline-recovery-policy-helper';

/**
 * BPA-OFFLINE-RECOVERY US-28.1 - support claims are refused at admission
 * (features/feature-28-offline-recovery.md, BP-COUNTRY-PROFILE-EVIDENCE-AC-001,
 * SC-001).
 *
 * Two runtime paths:
 *  1. Listed tuples. `runtimeAdmittedTuples` re-checks every tuple of the
 *     policy in force as the claim it projects (`tupleClaimRefusal`), so a
 *     tuple citing another country's or institution variant's cohort, or
 *     lacking its operation id or cohort id, contributes ZERO tuples to
 *     ProfileAdmissionPolicy, issuance, routes and the operator read. This
 *     file names those refusals for the redacted denial log.
 *  2. Submitted claims. `admitOfflineRecoverySupportClaims` is the pure
 *     admission step a release-steward claim passes before the signed release
 *     profile (ADR-007) carries it. A refused claim adds nothing; previously
 *     admitted tuples (for example the Kenyan claim) are returned unchanged.
 *
 * There is no public route and no flag: admission data changes only through
 * the signed release profile, and deny-by-default holds when anything is
 * missing.
 */

/** A listed tuple refused at admission: operation class and reason only. */
export interface OfflineRecoveryRefusedTuple {
  readonly operation: string;
  readonly reason: Exclude<OfflineRecoveryClaimRefusal, 'cohort_superseded'>;
}

/**
 * The listed tuples of an activating input whose claim is refused at
 * admission. Identifiers (profile, cohort, country) are deliberately omitted
 * so a log line built from this never carries a protected identifier.
 */
export function refusedOfflineRecoveryTuples(
  input: OfflineRecoveryPolicyInput,
): readonly OfflineRecoveryRefusedTuple[] {
  if (!input.activating) return [];
  const refused: OfflineRecoveryRefusedTuple[] = [];
  for (const tuple of input.tuples) {
    const reason = tupleClaimRefusal(tuple, input.cohorts);
    if (reason !== null) {
      refused.push({ operation: String(tuple.operation ?? ''), reason });
    }
  }
  return refused;
}

/**
 * Denial reason for the redacted log: `claim_refused_<reason>` when the only
 * listed tuples for `operation` were refused at admission, otherwise the
 * caller's own reason.
 */
export function offlineRecoveryDenialReason(
  input: OfflineRecoveryPolicyInput,
  operation: OfflineRecoveryOperation,
  fallback: string,
): string {
  if (runtimeAdmittedTuples(input).some((t) => t.operation === operation)) {
    return fallback;
  }
  const refused = refusedOfflineRecoveryTuples(input).find(
    (r) => r.operation === operation,
  );
  return refused ? `claim_refused_${refused.reason}` : fallback;
}

/** Outcome of submitting support claims for admission. */
export interface OfflineRecoveryClaimAdmission {
  /** The policy input with accepted claims' tuples appended, never replaced. */
  readonly input: OfflineRecoveryPolicyInput;
  /** One entry per submitted claim, in submission order. */
  readonly verdicts: readonly (
    | {
        readonly accepted: true;
        readonly operations: readonly OfflineRecoveryOperation[];
      }
    | { readonly accepted: false; readonly reason: OfflineRecoveryClaimRefusal }
  )[];
}

const tupleKey = (t: OfflineRecoveryAdmissionTuple): string =>
  [t.profileId, t.countryCode, t.institutionType, t.operation].join('\u0000');

/**
 * US-28.1: admit submitted support claims against the cohorts recorded in the
 * input. Each claim must name its exact operation ids and an evidence cohort
 * of the same country and institution variant; a Kenyan cohort never proves
 * a Ugandan or university claim. A refused claim contributes zero tuples, and
 * an accepted claim never overwrites an already admitted tuple for the same
 * key (the earlier claim stays valid and unchanged; a duplicate key is simply
 * not added).
 */
export function admitOfflineRecoverySupportClaims(
  input: OfflineRecoveryPolicyInput,
  claims: readonly OfflineRecoverySupportClaim[],
  effectiveFrom: Date,
  now: Date,
): OfflineRecoveryClaimAdmission {
  const tuples: OfflineRecoveryAdmissionTuple[] = [...input.tuples];
  const seen = new Set(tuples.map(tupleKey));
  const verdicts: OfflineRecoveryClaimAdmission['verdicts'][number][] = [];
  for (const claim of claims) {
    const verdict = evaluateSupportClaim(
      claim,
      input.cohorts,
      effectiveFrom,
      input.profileGeneration,
      now,
    );
    if (!verdict.accepted) {
      verdicts.push({ accepted: false, reason: verdict.reason });
      continue;
    }
    const added = verdict.tuples.filter((t) => !seen.has(tupleKey(t)));
    for (const t of added) {
      seen.add(tupleKey(t));
      tuples.push(t);
    }
    verdicts.push({
      accepted: true,
      operations: verdict.tuples.map((t) => t.operation),
    });
  }
  return { input: { ...input, tuples }, verdicts };
}
