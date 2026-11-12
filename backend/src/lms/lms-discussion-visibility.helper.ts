import type { LmsContributionRef } from './lms-discussion-contribution.port';

/** One transition fact the read projection needs. */
export interface LmsVisibilityFact {
  object_id: string;
  operation: string;
  actor_id: string;
  result_version: number;
  created_at: Date;
}

export interface LmsContributionView {
  id: string;
  parent_id: string | null;
  author_id: string;
  created_at: string;
  version: number;
  /** null when the server withholds the bytes (FR-002, FR-009, FR-010). */
  body: string | null;
  state: 'visible' | 'quarantined' | 'withheld';
  pinned: boolean;
  endorsed_version: number | null;
}

export interface LmsVisibilityInput {
  rows: Array<LmsContributionRef & { body: string }>;
  facts: readonly LmsVisibilityFact[];
  /** Latest correction body per contribution. */
  corrections: ReadonlyMap<string, { version: number; body: string }>;
  /** Contributions withheld because an ancestor is quarantined. */
  withheldDescendants: ReadonlySet<string>;
  /** Endorsers who still hold the endorse capability in this school. */
  currentEndorsers: ReadonlySet<string>;
}

/**
 * Server-side visibility projection of one thread page. Quarantine withholds
 * the bytes of the contribution (and of descendants under the declared thread
 * policy); a pin never discloses withheld bytes; an endorsement is projected
 * only while no later correction exists, the contribution is visible and the
 * endorser still holds the capability. The browser renders this state; it
 * never decides it.
 */
export function projectLmsThread(
  input: LmsVisibilityInput,
): LmsContributionView[] {
  const byObject = new Map<string, LmsVisibilityFact[]>();
  for (const f of input.facts) {
    const list = byObject.get(f.object_id) ?? [];
    list.push(f);
    byObject.set(f.object_id, list);
  }
  return input.rows.map((r) => {
    const facts = (byObject.get(r.id) ?? []).sort(
      (a, b) => a.created_at.getTime() - b.created_at.getTime(),
    );
    const quarantined = facts.some((f) => f.operation === 'quarantine');
    const withheld = !quarantined && input.withheldDescendants.has(r.id);
    const hidden = quarantined || withheld;
    const version = facts.reduce((v, f) => Math.max(v, f.result_version), 1);
    const correction = input.corrections.get(r.id);
    const lastCorrect = facts.filter((f) => f.operation === 'correct').pop();
    const lastEndorse = facts.filter((f) => f.operation === 'endorse').pop();
    const endorsementValid =
      !hidden &&
      lastEndorse !== undefined &&
      input.currentEndorsers.has(lastEndorse.actor_id) &&
      (!lastCorrect || lastCorrect.created_at < lastEndorse.created_at);
    return {
      id: r.id,
      parent_id: r.parentId,
      author_id: r.authorId,
      created_at: r.createdAt.toISOString(),
      version,
      body: hidden ? null : (correction?.body ?? r.body),
      state: quarantined ? 'quarantined' : withheld ? 'withheld' : 'visible',
      pinned: !hidden && facts.some((f) => f.operation === 'pin'),
      endorsed_version:
        lastEndorse && endorsementValid ? lastEndorse.result_version - 1 : null,
    };
  });
}
