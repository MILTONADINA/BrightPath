/**
 * BPB-FULL-PLATFORM-COVERAGE FR-004 / SC-004 - availability-claim scanner.
 *
 * Pure: finds sentences in documents, OpenAPI descriptions, API responses or
 * UI strings that state a census term (institution type, country, or the
 * "all 54 countries" reach) is available while the active approved profile
 * does not enable that exact term. A roadmap mention without an availability
 * verb is a census cell, not a claim, and a negated sentence ("not available")
 * is a refusal, not a claim. Marketing copy keeps its own gate [21]
 * (INV-TRUTH-028); this covers the surfaces gate [21] does not scan.
 */
import { AFRICAN_UN_MEMBER_COUNTRY_CODES } from './full-platform-coverage-census.catalogue';

export interface ClaimSource {
  readonly source: string;
  readonly text: string;
}

export interface AvailabilityClaimFinding {
  readonly source: string;
  readonly term: string;
  readonly sentence: string;
}

const INSTITUTION_TERMS: readonly string[] = [
  'pre-primary',
  'junior secondary',
  'postgraduate',
  'polytechnic',
  'university',
  'secondary',
  'primary',
  'college',
  'tvet',
];

const AVAILABILITY =
  /\b(available|supported|supports|now live|live in|launched|launching|operat(?:es|ing) in|serv(?:es|ing) (?:schools|institutions|learners) in)\b/i;
const NEGATION =
  /\b(not|no|never|unavailable|disabled|withheld|outside|out of|roadmap|candidate|later tranche)\b/i;
const REACH =
  /\b(all|every|across)\s+(54|fifty-four)\s+(african\s+)?countries\b/i;

/** English display names of the 54 census countries (Intl, no I/O). */
export function censusCountryNames(): ReadonlyMap<string, string> {
  const display = new Intl.DisplayNames(['en'], { type: 'region' });
  const names = new Map<string, string>();
  for (const code of AFRICAN_UN_MEMBER_COUNTRY_CODES) {
    const name = display.of(code);
    if (name && name !== code) names.set(name.toLowerCase(), code);
  }
  return names;
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function termsIn(
  sentence: string,
  countryNames: ReadonlyMap<string, string>,
): string[] {
  let rest = sentence.toLowerCase();
  const found: string[] = [];
  for (const term of INSTITUTION_TERMS) {
    const re = new RegExp(`\\b${term.replace(/[-\s]/g, '[-\\s]')}s?\\b`, 'g');
    if (re.test(rest)) {
      found.push(term);
      rest = rest.replace(re, ' ');
    }
  }
  for (const [name, code] of countryNames) {
    if (
      new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(
        rest,
      )
    ) {
      found.push(code);
    }
  }
  return found;
}

/**
 * FR-004: returns every unsupported availability claim. `enabledTerms` are
 * the exact institution terms (lower case) and country codes the active
 * approved profile enables; with no approved profile it is empty, so every
 * availability claim for a census term is a finding.
 */
export function findUnsupportedAvailabilityClaims(
  sources: readonly ClaimSource[],
  enabledTerms: readonly string[],
): AvailabilityClaimFinding[] {
  const enabled = new Set(enabledTerms.map((t) => t.toLowerCase()));
  const countryNames = censusCountryNames();
  const findings: AvailabilityClaimFinding[] = [];
  for (const { source, text } of sources) {
    for (const sentence of splitSentences(text)) {
      if (NEGATION.test(sentence)) continue;
      if (REACH.test(sentence)) {
        findings.push({ source, term: 'all-54-countries', sentence });
        continue;
      }
      if (!AVAILABILITY.test(sentence)) continue;
      for (const term of termsIn(sentence, countryNames)) {
        if (!enabled.has(term.toLowerCase()))
          findings.push({ source, term, sentence });
      }
    }
  }
  return findings;
}

/** Collects every `description`/`summary` string of an OpenAPI document. */
export function collectOpenApiDescriptions(
  doc: unknown,
  path = '$',
): ClaimSource[] {
  const out: ClaimSource[] = [];
  if (Array.isArray(doc)) {
    doc.forEach((v, i) =>
      out.push(...collectOpenApiDescriptions(v, `${path}[${i}]`)),
    );
  } else if (doc !== null && typeof doc === 'object') {
    for (const [k, v] of Object.entries(doc as Record<string, unknown>)) {
      const p = `${path}.${k}`;
      if ((k === 'description' || k === 'summary') && typeof v === 'string') {
        out.push({ source: p, text: v });
      } else out.push(...collectOpenApiDescriptions(v, p));
    }
  }
  return out;
}
