import type { CompetencyAwardDecision } from '../competency-attempts/competency-contract';

/** Newest first; the newest record is the base of the next decision. */
export function orderDecisions(decisions: CompetencyAwardDecision[]): CompetencyAwardDecision[] {
  return [...decisions].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function latestDecisionId(decisions: CompetencyAwardDecision[]): string | null {
  const superseded = new Set(decisions.map((d) => d.supersedes).filter(Boolean));
  const heads = decisions.filter((d) => !superseded.has(d.id));
  return orderDecisions(heads)[0]?.id ?? null;
}
