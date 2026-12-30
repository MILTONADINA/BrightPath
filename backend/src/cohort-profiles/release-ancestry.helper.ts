import type { ReleaseProvenanceVerifier } from './release-provenance.port';

/**
 * Protected-branch promotion ancestry (feature 08 US-08.5, FR-005,
 * BP-BLUEPRINT-0025-R01-AC-001, INV-VERIFY-050, ADR-004 and
 * docs/ops/BRANCHING_STRATEGY.md).
 *
 * A release commit is admissible only when facts read from an independent
 * source (never the manifest signer) show that:
 *  1. it is on protected `main`;
 *  2. it is a provenance-preserving two-parent `dev` -> `main` merge commit
 *     whose first parent is the previous `main` head and whose second parent
 *     is the promoted `dev` head (a squash, rebase or fast-forward fails);
 *  3. it was reconciled by a two-parent `main` -> `dev` merge commit that has
 *     the release commit as a parent and is reachable from current `dev`;
 *  4. a successful CI receipt exists for exactly that commit and run.
 * Pure decision plus a fail-closed adapter onto ReleaseProvenanceVerifier.
 */

export interface ReleaseReconciliationFacts {
  readonly commit_sha: string;
  readonly parents: readonly string[];
  readonly reachable_from_dev: boolean;
}

export interface ReleaseCiReceiptFacts {
  readonly commit_sha: string;
  readonly run_ref: string;
  readonly conclusion: string;
}

export interface ReleaseCommitFacts {
  readonly commit_sha: string;
  readonly parents: readonly string[];
  readonly on_main: boolean;
  readonly previous_main_head: string | null;
  readonly promoted_dev_head: string | null;
  readonly reconciliation: ReleaseReconciliationFacts | null;
  readonly ci_receipt: ReleaseCiReceiptFacts | null;
}

export type ReleaseAncestryDefect =
  | 'FACTS_MISMATCH'
  | 'NOT_ON_MAIN'
  | 'NOT_A_PROMOTION_MERGE'
  | 'RECONCILIATION_MISSING'
  | 'CI_RECEIPT_MISSING';

const COMMIT_SHA = /^[0-9a-f]{40}$/;

/** The first defect of the promotion ancestry, or null when it is clean. */
export function promotionAncestryDefect(
  commitSha: string,
  ciRunRef: string,
  facts: ReleaseCommitFacts,
): ReleaseAncestryDefect | null {
  if (!COMMIT_SHA.test(commitSha) || facts.commit_sha !== commitSha)
    return 'FACTS_MISMATCH';
  if (facts.on_main !== true) return 'NOT_ON_MAIN';
  const [first, second, ...rest] = facts.parents;
  if (
    rest.length > 0 ||
    !first ||
    !second ||
    !facts.previous_main_head ||
    !facts.promoted_dev_head ||
    first !== facts.previous_main_head ||
    second !== facts.promoted_dev_head
  )
    return 'NOT_A_PROMOTION_MERGE';
  const r = facts.reconciliation;
  if (
    !r ||
    r.reachable_from_dev !== true ||
    r.parents.length !== 2 ||
    !r.parents.includes(commitSha) ||
    r.commit_sha === commitSha
  )
    return 'RECONCILIATION_MISSING';
  const ci = facts.ci_receipt;
  if (
    !ci ||
    ci.commit_sha !== commitSha ||
    ci.run_ref !== ciRunRef ||
    ci.conclusion !== 'success'
  )
    return 'CI_RECEIPT_MISSING';
  return null;
}

/** Independent source of promotion facts (Git host API receipts, not the signer). */
export interface ReleaseAncestryFactSource {
  facts(
    commitSha: string,
    ciRunRef: string,
  ): Promise<ReleaseCommitFacts | null>;
}

/** Default: no verified source is configured, so no fact exists (fail closed). */
export class UnavailableReleaseAncestryFacts implements ReleaseAncestryFactSource {
  facts(): Promise<ReleaseCommitFacts | null> {
    return Promise.resolve(null);
  }
}

/** Provenance verdict from independently sourced ancestry facts; any doubt denies. */
export class AncestryReleaseProvenance implements ReleaseProvenanceVerifier {
  constructor(private readonly source: ReleaseAncestryFactSource) {}

  async verified(commitSha: string, ciRunRef: string): Promise<boolean> {
    try {
      const facts = await this.source.facts(commitSha, ciRunRef);
      return (
        facts !== null &&
        promotionAncestryDefect(commitSha, ciRunRef, facts) === null
      );
    } catch {
      return false;
    }
  }
}
