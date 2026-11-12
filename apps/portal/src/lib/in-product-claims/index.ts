/**
 * In-product (portal) copy claims check (feature 08 FR-007, INV-TRUTH-028,
 * INV-TRUTH-042, LB-08-PUBLIC-TEXT).
 *
 * Marketing text is already filtered against the reviewed claims artifact and
 * the backend checks submitted blocks through POST /profile/claims/check; this
 * module closes the remaining gap: portal translation catalogues and
 * pricing/plan copy. Every country, locale or provider the copy names is a
 * claim; a claim is supported only by an EVIDENCED cell of the reviewed
 * artifact. With no (or a malformed) artifact every claim is unsupported.
 * apps/portal/scripts/check-in-product-claims.mjs exits non-zero on any
 * unsupported claim so release can be blocked.
 */
import {
  REVIEWED_PROFILE_CLAIMS_ARTIFACT,
  parseProfileClaimsArtifact,
} from './claims-artifact';
import { buildClaimTerms, findTermHits, isTermEvidenced } from './claim-matcher';
import type { InProductCopyEntry } from './copy-sources';

export type { InProductCopyEntry } from './copy-sources';
export { flattenCatalogue, extractSourceCopy } from './copy-sources';
export {
  REVIEWED_PROFILE_CLAIMS_ARTIFACT,
  parseProfileClaimsArtifact,
  type ProfileClaimsArtifact,
  type ProfileClaimsArtifactCell,
} from './claims-artifact';

export interface UnsupportedInProductClaim {
  readonly source: string;
  readonly key: string;
  /** Vocabulary term that matched (canonical name or alias). */
  readonly term: string;
  /** The exact text span in the copy. */
  readonly match: string;
  readonly dimension: string;
  readonly subject: string;
}

/**
 * Every country, locale or provider claim in `entries` that no EVIDENCED cell
 * of the reviewed artifact supports, once per entry, dimension and subject.
 */
export function findUnsupportedInProductClaims(
  entries: readonly InProductCopyEntry[],
  rawArtifact: unknown = REVIEWED_PROFILE_CLAIMS_ARTIFACT,
): UnsupportedInProductClaim[] {
  const artifact = parseProfileClaimsArtifact(rawArtifact);
  const terms = buildClaimTerms(artifact);
  const evidenced = new Map<object, boolean>();
  const unsupported: UnsupportedInProductClaim[] = [];
  for (const entry of entries) {
    for (const hit of findTermHits(entry.text, terms)) {
      let ok = evidenced.get(hit.entry);
      if (ok === undefined) {
        ok = isTermEvidenced(hit.entry, artifact);
        evidenced.set(hit.entry, ok);
      }
      if (ok) continue;
      unsupported.push({
        source: entry.source,
        key: entry.key,
        term: hit.term,
        match: hit.match,
        dimension: hit.entry.dimension,
        subject: hit.entry.subject,
      });
    }
  }
  return unsupported;
}
