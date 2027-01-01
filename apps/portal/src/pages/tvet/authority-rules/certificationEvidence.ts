/** How one kind of evidence is shown in a certification rule. */
import type { CompositionComponent } from './authorityRulesApi';

export interface Evidence {
  mode: 'none' | 'terms' | 'score';
  terms: string[];
  minimum: string;
  maximum: string;
}

export const NO_EVIDENCE: Evidence = { mode: 'none', terms: [], minimum: '', maximum: '' };

/** The rule's components; null while one is incomplete or none is chosen. */
export function componentsOf(theory: Evidence, practical: Evidence): CompositionComponent[] | null {
  const read: CompositionComponent[] = [];
  for (const [evidence, value] of [
    ['theory', theory],
    ['practical', practical],
  ] as const) {
    if (value.mode === 'terms') {
      if (value.terms.length === 0) return null;
      read.push({ evidence, satisfying_terms: value.terms });
    } else if (value.mode === 'score') {
      if (!value.minimum.trim() || !value.maximum.trim()) return null;
      read.push({
        evidence,
        minimum_score: value.minimum.trim(),
        maximum_score: value.maximum.trim(),
      });
    }
  }
  return read.length > 0 ? read : null;
}
