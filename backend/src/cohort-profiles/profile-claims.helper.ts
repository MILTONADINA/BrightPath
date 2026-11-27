import { AFRICAN_COUNTRIES } from './african-countries';

/**
 * Reach claims (feature 08 FR-001, FR-007; BP-BLUEPRINT-0022-001, INV-TRUTH-028).
 * A claim is supported only by an EVIDENCED cell that names its evidence; a
 * missing cell is UNAVAILABLE, never assumed. Pure functions, no I/O.
 */

export type ProfileCellStatus = 'EVIDENCED' | 'UNAVAILABLE';

export interface ProfileCellRow {
  dimension: string;
  subject: string;
  label: string;
  status: string;
  evidence_ref: string | null;
}

export interface ProfileClaimCell {
  dimension: string;
  subject: string;
  label: string;
  status: ProfileCellStatus;
}

export interface UnsupportedClaim {
  block_index: number;
  term: string;
  dimension: string;
  subject: string;
}

/** EVIDENCED only when the stored cell says so AND carries an evidence reference. */
export function cellStatus(row: ProfileCellRow | undefined): ProfileCellStatus {
  return row && row.status === 'EVIDENCED' && !!row.evidence_ref
    ? 'EVIDENCED'
    : 'UNAVAILABLE';
}

/**
 * Public-safe projection: all 54 countries always listed (engineering scope),
 * every other dimension listed from the profile's own cells. No tenant data.
 */
export function projectClaims(
  rows: readonly ProfileCellRow[],
): ProfileClaimCell[] {
  const countryRows = new Map(
    rows.filter((r) => r.dimension === 'country').map((r) => [r.subject, r]),
  );
  const countries = AFRICAN_COUNTRIES.map((country) => ({
    dimension: 'country',
    subject: country.code,
    label: country.name,
    status: cellStatus(countryRows.get(country.code)),
  }));
  const others = rows
    .filter((r) => r.dimension !== 'country')
    .map((r) => ({
      dimension: r.dimension,
      subject: r.subject,
      label: r.label,
      status: cellStatus(r),
    }));
  return [...countries, ...others];
}

interface ClaimTerm {
  term: string;
  dimension: string;
  subject: string;
}

function claimTerms(rows: readonly ProfileCellRow[]): ClaimTerm[] {
  const terms: ClaimTerm[] = [];
  for (const country of AFRICAN_COUNTRIES) {
    for (const term of [country.name, ...country.aliases]) {
      terms.push({ term, dimension: 'country', subject: country.code });
    }
  }
  for (const row of rows) {
    if (row.dimension !== 'country' && row.label.trim().length >= 2) {
      terms.push({
        term: row.label,
        dimension: row.dimension,
        subject: row.subject,
      });
    }
  }
  // Longest first, so "Equatorial Guinea" is consumed before "Guinea".
  return terms.sort((a, b) => b.term.length - a.term.length);
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Finds every country, language, provider or other profile term a public text
 * names that has no EVIDENCED cell. Matching is whole-word and case-insensitive;
 * a matched span is blanked so a shorter name inside it is not re-counted.
 */
export function findUnsupportedClaims(
  blocks: readonly string[],
  rows: readonly ProfileCellRow[],
): UnsupportedClaim[] {
  const status = new Map(
    rows.map((r) => [`${r.dimension}:${r.subject}`, cellStatus(r)]),
  );
  const terms = claimTerms(rows);
  const unsupported: UnsupportedClaim[] = [];
  blocks.forEach((block, blockIndex) => {
    let text = block;
    for (const t of terms) {
      const pattern = new RegExp(
        `(^|[^\\p{L}\\p{N}])(${escapeRegex(t.term)})(?=$|[^\\p{L}\\p{N}])`,
        'giu',
      );
      let matched = false;
      text = text.replace(pattern, (_m, lead: string, hit: string) => {
        matched = true;
        return lead + ' '.repeat(hit.length);
      });
      if (
        matched &&
        status.get(`${t.dimension}:${t.subject}`) !== 'EVIDENCED'
      ) {
        const already = unsupported.some(
          (u) =>
            u.block_index === blockIndex &&
            u.dimension === t.dimension &&
            u.subject === t.subject,
        );
        if (!already) {
          unsupported.push({
            block_index: blockIndex,
            term: t.term,
            dimension: t.dimension,
            subject: t.subject,
          });
        }
      }
    }
  });
  return unsupported;
}
