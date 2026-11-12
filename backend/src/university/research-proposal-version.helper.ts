/**
 * BPB-RESEARCH-SUPERVISION FR-003 / US-77.2 - immutable proposal versions.
 *
 * A proposal is never edited in place. Each change appends a new version that
 * keeps the content digest, the transition that produced it and its provenance.
 * Versions are never removed; a superseded version stays retrievable. Pure
 * functions only: callers persist the returned array inside a transaction and
 * the unique (project_id, version) constraint is enforced in the database.
 *
 * Spec: features/feature-77-research-supervision.md FR-003, US-77.2, Key Entities
 * (ProposalVersion), Data Model (research_proposal_versions).
 */

export const PROPOSAL_TRANSITIONS = [
  'submitted',
  'approved',
  'revision_required',
  'rejected',
  'referred_for_ethics',
  'superseded',
] as const;
export type ProposalTransition = (typeof PROPOSAL_TRANSITIONS)[number];

export type ProposalProvenance = 'AUTHORED' | 'IMPORTED';

export interface ProposalVersion {
  readonly version: number;
  readonly contentDigest: string;
  readonly transition: ProposalTransition;
  readonly provenance: ProposalProvenance;
  readonly actorId: string;
  readonly recordedAt: number;
}

export type ProposalAppendRefusal =
  | 'DIGEST_INVALID'
  | 'TRANSITION_INVALID'
  | 'ACTOR_REQUIRED'
  | 'VERSION_CONFLICT';

/** Appends a new immutable version. Returns a new array; the input is never mutated. */
export function appendProposalVersion(
  versions: readonly ProposalVersion[],
  input: {
    readonly contentDigest: string;
    readonly transition: ProposalTransition;
    readonly actorId: string;
    readonly recordedAt: number;
    readonly provenance?: ProposalProvenance;
    /** The version the author read; a stale base is a conflict, not a silent fork. */
    readonly baseVersion: number;
  },
):
  | { ok: true; versions: readonly ProposalVersion[]; version: ProposalVersion }
  | { ok: false; reason: ProposalAppendRefusal } {
  if (!/^[a-f0-9]{64}$/.test(input.contentDigest))
    return { ok: false, reason: 'DIGEST_INVALID' };
  if (!(PROPOSAL_TRANSITIONS as readonly string[]).includes(input.transition)) {
    return { ok: false, reason: 'TRANSITION_INVALID' };
  }
  if (!input.actorId) return { ok: false, reason: 'ACTOR_REQUIRED' };
  const current =
    versions.length === 0
      ? 0
      : Math.max(...versions.map((version) => version.version));
  if (input.baseVersion !== current)
    return { ok: false, reason: 'VERSION_CONFLICT' };
  const version: ProposalVersion = Object.freeze({
    version: current + 1,
    contentDigest: input.contentDigest,
    transition: input.transition,
    provenance: input.provenance ?? 'AUTHORED',
    actorId: input.actorId,
    recordedAt: input.recordedAt,
  });
  return { ok: true, versions: Object.freeze([...versions, version]), version };
}

/** Looks up an exact version; a superseded version is still returned, never dropped. */
export function findProposalVersion(
  versions: readonly ProposalVersion[],
  version: number,
): ProposalVersion | null {
  return versions.find((candidate) => candidate.version === version) ?? null;
}
