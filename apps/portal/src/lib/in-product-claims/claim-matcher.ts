/**
 * Pure term matching for the in-product claims check (feature 08 FR-007,
 * INV-TRUTH-028, INV-TRUTH-042).
 *
 * The matching rule is copied from findUnsupportedClaims in
 * backend/src/cohort-profiles/profile-claims.helper.ts: whole names only
 * (no letter or digit on either side), case-insensitive, longest term first,
 * and a matched span is blanked so a shorter name inside it ("Guinea" in
 * "Equatorial Guinea", "Sudan" in "South Sudan") is not re-counted. Aliases
 * resolve to their entry's subject. Look-alike folding is copied from
 * normalizeForClaims in apps/marketing/src/lib/public-claims.ts.
 */
import type { ProfileClaimsArtifact } from './claims-artifact';
import {
  CLAIM_DIMENSIONS,
  CLAIM_VOCABULARY,
  type ClaimVocabularyEntry,
} from './claim-vocabulary';

export interface ClaimTerm {
  readonly term: string;
  readonly entry: ClaimVocabularyEntry;
  readonly pattern: RegExp;
}

/**
 * Fold look-alike characters so a claim cannot hide behind them: compatibility
 * forms, every Unicode hyphen or minus, curly apostrophes and invisible
 * characters (soft hyphen, zero-width).
 */
export function normalizeCopy(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, '')
    .replace(/[‐-―−﹘﹣－]/g, '-')
    .replace(/[‘’ʼ]/g, "'");
}

/** Comparison key for names and labels. */
export function foldName(text: string): string {
  return normalizeCopy(text)
    .trim()
    .replace(/[\s-]+/g, ' ')
    .toLocaleLowerCase('en');
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Hyphens match a hyphen or whitespace; spaces match any whitespace run. */
function termPattern(term: string): RegExp {
  const body = escapeRegex(normalizeCopy(term).trim())
    .replace(/-/g, '[-\\s]')
    .replace(/ +/g, '\\s+');
  return new RegExp(`(^|[^\\p{L}\\p{N}])(${body})(?=$|[^\\p{L}\\p{N}])`, 'giu');
}

/**
 * Locale/provider labels a reviewed artifact names that the built-in
 * vocabulary does not; the backend also matches every non-country cell label.
 * Countries stay the closed 54-state list.
 */
function artifactEntries(
  artifact: ProfileClaimsArtifact | null,
): ClaimVocabularyEntry[] {
  if (!artifact) return [];
  const known = new Set(
    CLAIM_VOCABULARY.flatMap((e) => e.names.map((n) => `${e.dimension}\u0000${foldName(n)}`)),
  );
  const extra = new Map<string, ClaimVocabularyEntry>();
  for (const cell of artifact.cells) {
    if (cell.dimension === 'country' || !CLAIM_DIMENSIONS.includes(cell.dimension)) {
      continue;
    }
    const key = `${cell.dimension}\u0000${foldName(cell.label)}`;
    if (foldName(cell.label).length < 2 || known.has(key) || extra.has(key)) continue;
    extra.set(key, { dimension: cell.dimension, subject: cell.subject, names: [cell.label] });
  }
  return [...extra.values()];
}

/** Every detectable term, longest first. */
export function buildClaimTerms(artifact: ProfileClaimsArtifact | null): ClaimTerm[] {
  const terms: ClaimTerm[] = [];
  for (const entry of [...CLAIM_VOCABULARY, ...artifactEntries(artifact)]) {
    for (const term of entry.names) {
      terms.push({ term, entry, pattern: termPattern(term) });
    }
  }
  return terms.sort((a, b) => b.term.length - a.term.length);
}

/**
 * True only when an EVIDENCED cell of the term's dimension names the same
 * subject, or labels it with one of the entry's own names. No artifact, an
 * UNAVAILABLE cell or a different dimension never supports a claim.
 */
export function isTermEvidenced(
  entry: ClaimVocabularyEntry,
  artifact: ProfileClaimsArtifact | null,
): boolean {
  if (!artifact) return false;
  const subject = entry.subject.toLocaleLowerCase('en');
  const names = new Set(entry.names.map(foldName));
  return artifact.cells.some(
    (cell) =>
      cell.dimension === entry.dimension &&
      cell.status === 'EVIDENCED' &&
      (cell.subject.toLocaleLowerCase('en') === subject || names.has(foldName(cell.label))),
  );
}

export interface TermHit {
  readonly term: string;
  readonly match: string;
  readonly entry: ClaimVocabularyEntry;
}

/** Every vocabulary term one copy text names, once per dimension and subject. */
export function findTermHits(rawText: string, terms: readonly ClaimTerm[]): TermHit[] {
  let text = normalizeCopy(rawText);
  const hits: TermHit[] = [];
  const seen = new Set<string>();
  for (const t of terms) {
    t.pattern.lastIndex = 0;
    const matched: string[] = [];
    text = text.replace(t.pattern, (_m, lead: string, hit: string) => {
      matched.push(hit);
      return lead + ' '.repeat(hit.length);
    });
    if (matched.length === 0) continue;
    const key = `${t.entry.dimension}\u0000${t.entry.subject}`;
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({ term: t.term, match: matched[0], entry: t.entry });
  }
  return hits;
}
