// Feature 45 (FR-005, FR-006, US-45.4) staff mentorship review queue and
// relationship actions. Calls the NestJS backend only, never Supabase.
//
// The wire types below are HAND-MIRRORED from
// backend/src/alumni/dto/alumni-mentorship.dto.ts and the services that
// return the rows (alumni-mentorship-match / -review / -relationship). The
// OpenAPI spec (backend/openapi.json) is NOT regenerated this round, so these
// mirrors stand in for a generated projection until the integrator
// regenerates it.
//
// Every mutation sends the Idempotency-Key header and a body intent_id with
// the SAME value. The caller generates that value once per user intent and
// reuses it unchanged on retry (a lost response replays the original result).
// Error discrimination lives in pages/alumni/mentorship/mentorship-errors.ts.

import { backendApi } from './backendApi';

/** Hard upper bound of the review queue page (GET /mentorship/proposals). */
export const MENTORSHIP_PROPOSAL_PAGE_MAX = 100;
/** Default page size from the spec (25 rows per page, low bandwidth). */
export const MENTORSHIP_PROPOSAL_PAGE_DEFAULT = 25;

// ---- Wire types (hand-mirrored) ----

/** Explainable factors only: programme/industry/availability, no score. */
export interface MentorshipProposalFactors {
  programme?: string;
  industry?: string;
  availability?: string;
}

export interface MentorshipProposal {
  id: string;
  request_id: string;
  offer_id: string;
  factors: MentorshipProposalFactors;
  state: string;
  version: number;
  created_at: string;
}

export interface MentorshipProposalPage {
  data: MentorshipProposal[];
  nextCursor: string | null;
}

export type MentorshipConflict = 'CLEAR' | 'FLAGGED';
export type MentorshipSuitability = 'SUITABLE' | 'UNSUITABLE';
export type MentorshipDisclosure = 'COMPLETE' | 'INCOMPLETE';
export type MentorshipConsent = 'CONFIRMED' | 'MISSING';
export type MentorshipDecision = 'APPROVED' | 'REJECTED';

export interface MentorshipReviewInput {
  expected_version: number;
  conflict: MentorshipConflict;
  suitability: MentorshipSuitability;
  disclosure: MentorshipDisclosure;
  consent: MentorshipConsent;
  decision: MentorshipDecision;
  reason: string;
  /** ISO-8601; the backend DTO requires it for every decision. */
  window_end: string;
}

/**
 * Relationship fields the portal is allowed to keep. Participant user ids
 * and any contact data are deliberately dropped by toRelationshipSummary.
 */
export interface MentorshipRelationshipSummary {
  id: string;
  window_start: string | null;
  window_end: string | null;
  state: string | null;
}

export interface MentorshipReviewOutcome {
  reviewId: string | null;
  decision: MentorshipDecision | null;
  relationship: MentorshipRelationshipSummary | null;
}

export type MentorshipCheckInStatus = 'OK' | 'CONCERN';
export interface MentorshipCheckInInput {
  status: MentorshipCheckInStatus;
  /** ISO-8601 */
  occurred_at: string;
}
export interface MentorshipCheckInRecord {
  id: string;
  status: string;
  occurred_at: string;
}

export type MentorshipComplaintCategory = 'CONDUCT' | 'SAFETY' | 'CONTACT' | 'OTHER';
export interface MentorshipComplaintInput {
  category: MentorshipComplaintCategory;
  summary: string;
}
export interface MentorshipComplaintRecord {
  id: string;
  routed_to: string;
  state: string;
}

export type MentorshipExitMode = 'EXIT' | 'REASSIGN';
export const MENTORSHIP_EXIT_REASONS = [
  'PARTICIPANT_WITHDREW',
  'CONFLICT_FOUND',
  'ELIGIBILITY_CHANGED',
  'WINDOW_ENDED',
  'OTHER',
] as const;
export type MentorshipExitReason = (typeof MENTORSHIP_EXIT_REASONS)[number];
export interface MentorshipExitInput {
  mode: MentorshipExitMode;
  reason_code: MentorshipExitReason;
}
export interface MentorshipExitRecord {
  id: string;
  mode: string;
  reason_code: string;
}

// ---- Intent ids ----

/** One id per user intent; reuse it on retry, mint a new one after an answer. */
export function newMentorshipIntentId(): string {
  return crypto.randomUUID();
}

function idempotent(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

// ---- Projections (keep only fields the portal may hold) ----

type Row = Record<string, unknown>;

function asRow(v: unknown): Row {
  return typeof v === 'object' && v !== null ? (v as Row) : {};
}

function str(v: unknown): string | null {
  return typeof v === 'string' ? v : null;
}

export function toRelationshipSummary(row: unknown): MentorshipRelationshipSummary | null {
  const r = asRow(row);
  const id = str(r.id);
  if (!id) return null;
  return {
    id,
    window_start: str(r.window_start),
    window_end: str(r.window_end),
    state: str(r.state),
  };
}

function toProposal(row: unknown): MentorshipProposal | null {
  const r = asRow(row);
  const id = str(r.id);
  if (!id || typeof r.version !== 'number') return null;
  const f = asRow(r.factors);
  return {
    id,
    request_id: str(r.request_id) ?? '',
    offer_id: str(r.offer_id) ?? '',
    // Allowlist: any other key (for example a score or rank) is dropped.
    factors: {
      programme: str(f.programme) ?? undefined,
      industry: str(f.industry) ?? undefined,
      availability: str(f.availability) ?? undefined,
    },
    state: str(r.state) ?? '',
    version: r.version,
    created_at: str(r.created_at) ?? '',
  };
}

// ---- Calls ----

export async function listMentorshipProposals(
  params: { limit?: number; after?: string | null } = {},
): Promise<MentorshipProposalPage> {
  const limit = Math.min(
    Math.max(params.limit ?? MENTORSHIP_PROPOSAL_PAGE_DEFAULT, 1),
    MENTORSHIP_PROPOSAL_PAGE_MAX,
  );
  const query: Record<string, string | number> = { limit };
  if (params.after) query.after = params.after;
  const { data } = await backendApi.get<{ data?: unknown[]; nextCursor?: string | null }>(
    '/mentorship/proposals',
    { params: query },
  );
  const rows = Array.isArray(data?.data) ? data.data : [];
  return {
    data: rows
      .slice(0, MENTORSHIP_PROPOSAL_PAGE_MAX)
      .map(toProposal)
      .filter((p): p is MentorshipProposal => p !== null),
    nextCursor: typeof data?.nextCursor === 'string' ? data.nextCursor : null,
  };
}

export async function reviewMentorshipProposal(
  proposalId: string,
  input: MentorshipReviewInput,
  intentId: string,
): Promise<MentorshipReviewOutcome> {
  const { data } = await backendApi.post<{ review?: unknown; relationship?: unknown }>(
    `/mentorship/proposals/${encodeURIComponent(proposalId)}/review`,
    { ...input, intent_id: intentId },
    idempotent(intentId),
  );
  const review = asRow(data?.review);
  const decision =
    review.decision === 'APPROVED' || review.decision === 'REJECTED' ? review.decision : null;
  return {
    reviewId: str(review.id),
    decision,
    relationship: toRelationshipSummary(data?.relationship),
  };
}

export async function recordMentorshipCheckIn(
  relationshipId: string,
  input: MentorshipCheckInInput,
  intentId: string,
): Promise<MentorshipCheckInRecord> {
  const { data } = await backendApi.post<Row>(
    `/mentorship/relationships/${encodeURIComponent(relationshipId)}/check-ins`,
    { ...input, intent_id: intentId },
    idempotent(intentId),
  );
  const r = asRow(data);
  return {
    id: str(r.id) ?? '',
    status: str(r.status) ?? input.status,
    occurred_at: str(r.occurred_at) ?? input.occurred_at,
  };
}

export async function raiseMentorshipComplaint(
  relationshipId: string,
  input: MentorshipComplaintInput,
  intentId: string,
): Promise<MentorshipComplaintRecord> {
  const { data } = await backendApi.post<Row>(
    `/mentorship/relationships/${encodeURIComponent(relationshipId)}/complaints`,
    { ...input, intent_id: intentId },
    idempotent(intentId),
  );
  const r = asRow(data);
  return { id: str(r.id) ?? '', routed_to: str(r.routed_to) ?? '', state: str(r.state) ?? '' };
}

export async function exitMentorshipRelationship(
  relationshipId: string,
  input: MentorshipExitInput,
  intentId: string,
): Promise<MentorshipExitRecord> {
  const { data } = await backendApi.post<Row>(
    `/mentorship/relationships/${encodeURIComponent(relationshipId)}/exit`,
    { ...input, intent_id: intentId },
    idempotent(intentId),
  );
  const r = asRow(data);
  return {
    id: str(r.id) ?? '',
    mode: str(r.mode) ?? input.mode,
    reason_code: str(r.reason_code) ?? input.reason_code,
  };
}
